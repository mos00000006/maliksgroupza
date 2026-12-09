import { env } from "cloudflare:workers";
import { getHubMember } from "../../access";
import { canEditCatalogue, canManageCatalogue, initCatalogueTable, productResponse } from "../shared";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await initCatalogueTable();
  const member = await getHubMember({ allowBuyerAccess: true });
  if (!member || !canEditCatalogue(member))
    return Response.json({ error: "Catalogue editing is restricted." }, { status: 403 });
  const { id } = await params;
  const existing = await env.DB.prepare(
    "SELECT * FROM catalogue_products WHERE id=? AND active=1",
  )
    .bind(id)
    .first<Record<string, unknown>>();
  if (!existing) return Response.json({ error: "Product not found." }, { status: 404 });

  const form = await req.formData();
  const expectedUpdatedAt = form.get("expected_updated_at");
  if (typeof expectedUpdatedAt !== "string" || !expectedUpdatedAt)
    return Response.json({ error: "Refresh the catalogue and reopen this product before editing." }, { status: 428 });
  if (expectedUpdatedAt !== String(existing.updated_at || ""))
    return Response.json({ error: "Another user changed this product. Close the editor, refresh and reopen it before saving." }, { status: 409 });
  const code = String(form.get("code") || existing.code || "").trim();
  const name = String(form.get("name") || existing.name || "").trim();
  const description = String(form.get("description") ?? existing.description ?? "").trim();
  const requestedCategory = String(form.get("category") || existing.category || "General").trim() || "General";
  const category = /\bblinds?\b/i.test(name) && !/\bblind\s+(?:flanges?|caps?|rivets?|plugs?|nuts?)\b/i.test(name)
    ? "Window Blinds & Treatments" : requestedCategory;
  const image = form.get("image");
  if (!code || !name)
    return Response.json({ error: "Product code and product name are required." }, { status: 400 });

  let imageKey = String(existing.image_key || "");
  let imageName = String(existing.image_name || "");
  let imageType = String(existing.image_type || "");
  let imageSize = Number(existing.image_size || 0);
  let newImageKey = "";
  if (image instanceof File && image.size > 0) {
    if (!image.type.startsWith("image/"))
      return Response.json({ error: "Catalogue pictures must be image files." }, { status: 400 });
    if (image.size > 8 * 1024 * 1024)
      return Response.json({ error: "Catalogue product pictures are limited to 8MB." }, { status: 400 });
    newImageKey = `catalogue/${crypto.randomUUID()}-${image.name}`;
    await env.BUCKET.put(newImageKey, await image.arrayBuffer(), {
      httpMetadata: { contentType: image.type || "application/octet-stream" },
    });
    imageKey = newImageKey;
    imageName = image.name;
    imageType = image.type || "application/octet-stream";
    imageSize = image.size;
  }

  const timestamp = new Date().toISOString();
  const now = timestamp === expectedUpdatedAt ? new Date(Date.parse(timestamp) + 1).toISOString() : timestamp;
  try {
    const row = await env.DB.prepare(
      `UPDATE catalogue_products SET
       code=?,name=?,description=?,category=?,image_name=?,image_type=?,image_size=?,image_key=?,updated_by=?,updated_at=?
       WHERE id=? AND active=1 AND updated_at=? RETURNING *`,
    )
      .bind(
        code,
        name,
        description,
        category,
        imageName,
        imageType,
        imageSize,
        imageKey,
        member.email,
        now,
        id,
        expectedUpdatedAt,
      )
      .first<Record<string, unknown>>();
    if (!row) {
      if (newImageKey) await env.BUCKET.delete(newImageKey).catch(() => undefined);
      return Response.json({ error: "Another user changed or removed this product. Close the editor and reload before saving." }, { status: 409 });
    }
    const oldKey = String(existing.image_key || "");
    if (newImageKey && oldKey && oldKey !== newImageKey && !oldKey.startsWith("static:") && !oldKey.startsWith("external:"))
      await env.BUCKET.delete(oldKey).catch(() => undefined);
    return Response.json({ product: row ? productResponse(row) : null });
  } catch (error) {
    if (newImageKey) await env.BUCKET.delete(newImageKey).catch(() => undefined);
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("unique") || message.includes("constraint"))
      return Response.json({ error: `Product code ${code} already exists.` }, { status: 409 });
    return Response.json({ error: "The catalogue product could not be saved." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await initCatalogueTable();
  const member = await getHubMember();
  if (!member || !canManageCatalogue(member.email))
    return Response.json({ error: "Catalogue editing is restricted." }, { status: 403 });
  const { id } = await params;
  const existing = await env.DB.prepare(
    "SELECT image_key FROM catalogue_products WHERE id=? AND active=1",
  )
    .bind(id)
    .first<{ image_key: string }>();
  if (!existing) return Response.json({ error: "Product not found." }, { status: 404 });
  await env.DB.prepare(
    "UPDATE catalogue_products SET active=0,updated_by=?,updated_at=? WHERE id=?",
  )
    .bind(member.email, new Date().toISOString(), id)
    .run();
  if (existing.image_key && !existing.image_key.startsWith("static:") && !existing.image_key.startsWith("external:"))
    await env.BUCKET.delete(existing.image_key).catch(() => undefined);
  return Response.json({ ok: true });
}
