"use client";
import AssessmentCentreLink from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import WorkspacesModal, { type WorkspaceTask } from "./workspaces-modal";
import SidekickModal from "./sidekick-modal";
import OperationalView, { type HubTask } from "./operational-view";
import SopLibrary from "./sop-library";
import PwaInstallButton from "./pwa-install-button";
import Catalogue from "./catalogue";
import BuyerWorkspace from "./buyer-workspace";
import StockOrdersWorkspace from "./stock-orders-workspace";
import StoreControls from "./store-controls";
import EmployeeRecords from "./employee-records";
import StoreSpecials from "./store-specials";
import EcommerceControl from "./ecommerce-control";
import SystemControlCentre from "./system-control-centre";
import BranchIntelligence from "./branch-intelligence";
import { canViewBranchIntelligence } from "./lib/branch-intelligence-policy";
import SystemClientMonitor from "./system-client-monitor";
import RolloutOnboardingCentre from "./rollout-onboarding-centre";
import OnboardingGate from "./onboarding-gate";
import styles from "./professional-hub.module.css";
type Status = "Not started" | "In progress" | "Blocked" | "Returned" | "Complete";
type QuickWorkflowKind = "audit" | "incident" | "capex" | "stock";
type Task = {
  id: number;
  title: string;
  project: string;
  owner: string;
  assignee: string;
  assignee_email: string;
  due: string;
  priority: "High" | "Medium" | "Low";
  status: Status;
  description: string;
  task_type: string;
  task_group: string;
  approval_status: string;
  created_by: string;
  created_at: string;
};
type Comment = { id: number; body: string; author: string; created_at: string };
type TaskChecklistItem = {
  id: number; body: string; position: number; done: number;
  done_by: string; done_at: string; created_by: string; created_at: string;
};
type TaskActivityEntry = {
  id: number; action: string; details: string; actor_name: string; created_at: string;
};
type Attachment = {
  id: number;
  name: string;
  type: string;
  size: number;
  uploaded_by: string;
  created_at: string;
};
type Workspace = {
  id: number;
  name: string;
  type: string;
  region: string;
  manager: string;
};
export type TeamMember = {
  id: number;
  name: string;
  email: string;
  role: string;
  department: string;
  invite_status?: string;
  invite_sent_at?: string;
  access_scope?: string;
  workspace_access?: string | string[];
};
type HubInvitation = {
  name: string;
  email: string;
  role: string;
  department: string;
  invite_url: string;
  delivery: "sent" | "ready";
  delivery_error?: string;
  access_scope?: string;
  workspace_access?: string[];
};
type HubNotification = {
  id: number;
  task_id: number;
  title: string;
  message: string;
  read_at: string;
  created_at: string;
  project: string;
  due: string;
  status: string;
  notification_type?: string;
};
type CurrentHubUser = {
  name: string;
  email: string;
  role?: string;
  department?: string;
  access_scope?: string;
  workspace_access?: string | string[];
};
const nav = [
  "Executive Overview",
  "Branch Intelligence",
  "My Work",
  "Store Operations",
  "Sales / Tills",
  "Store Specials",
  "E-Commerce Control",
  "Store Audits",
  "Daily Checklists",
  "Store Ranking",
  "Employee Records",
  "Buyer Workspace",
  "Stock Orders",
  "Wholesale Division",
  "Developments",
  "Financials & P&L",
  "Receiving & Dispatch",
  "SOP & Manuals",
  "Approvals",
  "Reports",
  "Our Catalogue",
  "System Control Centre",
  "Rollout & Onboarding",
];

function SidebarIcon({ name }: { name: string }) {
  const common = {
    width: 19,
    height: 19,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (name) {
    case "Company Workspaces":
      return (
        <svg {...common}>
          <path d="M4 20V8.8L9 6v14" />
          <path d="M9 20V4h7v16" />
          <path d="M16 9h4v11" />
          <path d="M6.5 11h.01M6.5 14h.01M12 7h1M12 10h1M12 13h1M18 12h.01M18 15h.01" />
          <path d="M2.5 20h19" />
        </svg>
      );
    case "Executive Overview":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="14" rx="2.2" />
          <path d="M7 14v-3M11 14V8M15 14v-5M19 14v-7" />
          <path d="M8 21h8M12 18v3" />
        </svg>
      );
    case "Branch Intelligence":
      return <svg {...common}><path d="M3 20h18M5 17V9h4v8M10 17V5h4v12M15 17v-5h4v5"/><path d="m4 6 5-3 5 1 5-3"/></svg>;
    case "My Work":
      return (
        <svg {...common}>
          <rect x="5" y="4" width="14" height="17" rx="2.2" />
          <path d="M9 4.5V3h6v1.5" />
          <path d="m8.5 12 2.1 2.1 4.9-5" />
          <path d="M8.5 17h7" />
        </svg>
      );
    case "Store Operations":
      return (
        <svg {...common}>
          <path d="M4 9h16l-1.2-4H5.2L4 9Z" />
          <path d="M5 9v10h14V9" />
          <path d="M9 19v-5h6v5" />
          <path d="M4 9c.3 1.4 1.1 2.1 2.2 2.1S8 10.4 8 9c.3 1.4 1.1 2.1 2.2 2.1S12 10.4 12 9c.3 1.4 1.1 2.1 2.2 2.1S16 10.4 16 9c.3 1.4 1.1 2.1 2.2 2.1S20 10.4 20 9" />
        </svg>
      );
    case "Store Specials":
      return (
        <svg {...common}>
          <path d="M4 11v4l10-3V6L4 9v2Z" />
          <path d="M14 8.2c2.8.7 4.4 2.2 5 4.3-1.5 2.1-3.2 3.3-5 3.7" />
          <path d="M6.5 15.2 8 20h3l-1.8-5.8" />
          <path d="M18.5 6.5 20 5M19.5 9h2M18.5 11.5l1.5 1.5" />
        </svg>
      );
    case "E-Commerce Control":
      return (
        <svg {...common}>
          <path d="M4 7h16l-1 12H5L4 7Z" />
          <path d="M8 7a4 4 0 0 1 8 0" />
          <path d="M8 12h8M8 15h5" />
          <circle cx="18" cy="17" r="2.5" />
          <path d="m19.8 18.8 1.7 1.7" />
        </svg>
      );
    case "Store Audits":
      return (
        <svg {...common}>
          <path d="M6 4.5h9l3 3V13" />
          <path d="M15 4.5V8h3" />
          <path d="M6 4.5v15h7" />
          <path d="M8.5 10h5M8.5 13h3" />
          <circle cx="17" cy="17" r="3" />
          <path d="m19.2 19.2 2.1 2.1" />
        </svg>
      );
    case "Daily Checklists":
      return (
        <svg {...common}>
          <rect x="4" y="3" width="16" height="18" rx="2.2" />
          <path d="m7 8 1.4 1.4L11 6.8M13 8h4" />
          <path d="m7 13 1.4 1.4L11 11.8M13 13h4" />
          <path d="m7 18 1.4 1.4 2.6-2.6M13 18h4" />
        </svg>
      );
    case "Store Ranking":
      return (
        <svg {...common}>
          <path d="M5 20v-5h4v5M10 20v-9h4v9M15 20V7h4v13" />
          <path d="m12 3 .8 1.6 1.8.3-1.3 1.3.3 1.8L12 7.1 10.4 8l.3-1.8-1.3-1.3 1.8-.3L12 3Z" />
          <path d="M3 20h18" />
        </svg>
      );
    case "Employee Records":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2.4" />
          <circle cx="8.3" cy="10" r="2.2" />
          <path d="M5.5 16c.7-2 1.7-3 2.8-3 1.2 0 2.2 1 2.9 3" />
          <path d="M14 9h4M14 12h4M14 15h3" />
        </svg>
      );
    case "Buyer Workspace":
      return (
        <svg {...common}>
          <path d="M4 6h16v13H4z" />
          <path d="M8 6V4h8v2" />
          <path d="M4 10h16" />
          <path d="M8 14h3M8 17h5" />
          <path d="m15.5 14.5 1.4 1.4 2.8-3" />
        </svg>
      );
    case "Stock Orders":
      return (
        <svg {...common}>
          <path d="M4 5h16v14H4z" />
          <path d="M4 9h16M8 5v4M16 5v4" />
          <path d="M7 13h4M7 16h7" />
          <path d="m16 13 1.5 1.5L20 12" />
        </svg>
      );
    case "Wholesale Division":
      return (
        <svg {...common}>
          <path d="m3.5 8 4.5-3 4.5 3-4.5 3-4.5-3Z" />
          <path d="m8 11 4.5-3 4.5 3-4.5 3L8 11Z" />
          <path d="M3.5 8v5L8 16l4.5-3v-2" />
          <path d="M8 11v5M12.5 14v3l4.5 2.5 4-2.2" />
          <path d="M17 10.5h4v4" />
          <path d="m21 10.5-5 5" />
        </svg>
      );
    case "Developments":
      return (
        <svg {...common}>
          <path d="M5 19h14" />
          <path d="M6 16 16.8 5.2a1.7 1.7 0 0 1 2.4 0l.6.6a1.7 1.7 0 0 1 0 2.4L9 19H6v-3Z" />
          <path d="m15.5 6.5 3 3" />
          <path d="M4 5h7M4 9h4M4 13h2" />
        </svg>
      );
    case "Financials & P&L":
      return (
        <svg {...common}>
          <path d="M4 19V5" />
          <path d="M4 19h16" />
          <path d="m7 15 4-4 3 2 5-6" />
          <path d="M16 7h3v3" />
          <circle cx="9" cy="7" r="2.2" />
          <path d="M9 5.7v2.6M8.3 6.4h1.1a.7.7 0 0 1 0 1.4H8.3" />
        </svg>
      );
    case "Receiving & Dispatch":
      return (
        <svg {...common}>
          <path d="M8 5H4v4" />
          <path d="M4 9c1.6-3 4-4.5 7.2-4.5H17" />
          <path d="m17 2 3 2.5L17 7" />
          <path d="M16 19h4v-4" />
          <path d="M20 15c-1.6 3-4 4.5-7.2 4.5H7" />
          <path d="m7 17-3-2.5L7 12" />
        </svg>
      );
    case "SOP & Manuals":
      return (
        <svg {...common}>
          <path d="M4 5.5C6.8 4.3 9 4.4 12 6v14c-3-1.6-5.2-1.7-8-.5v-14Z" />
          <path d="M20 5.5C17.2 4.3 15 4.4 12 6v14c3-1.6 5.2-1.7 8-.5v-14Z" />
          <path d="M7 9h2M7 12h2M15 9h2M15 12h2" />
        </svg>
      );
    case "Approvals":
      return (
        <svg {...common}>
          <path d="M12 3 19 6v5.2c0 4.4-2.7 7.8-7 9.8-4.3-2-7-5.4-7-9.8V6l7-3Z" />
          <path d="m8.5 12 2.2 2.2 4.8-5" />
        </svg>
      );
    case "Reports":
      return (
        <svg {...common}>
          <path d="M6 3h8l4 4v14H6V3Z" />
          <path d="M14 3v5h4" />
          <path d="M9 17v-3M12 17v-5M15 17v-7" />
          <path d="M8.5 9h3" />
        </svg>
      );
    case "Our Catalogue":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2.2" />
          <path d="M3 10h18M3 15h18M9 4v16M15 4v16" />
          <path d="M5.2 7h1.6M11.2 12h1.6M17.2 17h1.6" />
        </svg>
      );
    case "System Control Centre":
      return (
        <svg {...common}>
          <path d="M12 3 19 6v5.3c0 4.5-2.8 7.8-7 9.7-4.2-1.9-7-5.2-7-9.7V6l7-3Z" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
          <circle cx="12" cy="12" r="6.5" />
        </svg>
      );
    case "Rollout & Onboarding":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.8 19c.6-3.4 2.4-5.2 5.2-5.2 1.4 0 2.5.4 3.4 1.2" />
          <path d="m14 16 2 2 4-5" />
          <path d="M16.5 4.5h4v4" />
          <path d="m20.5 4.5-5 5" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      );
  }
}
const HUMAN_RESOURCE_ROLE = "Human Resource (HR)";
const BUYER_ROLE = "Buyer";
const BRANCH_STOCK_ROLE = "Branch Stock Orders";
const SALES_TILLS_ROLE = "Sales / Tills";
const navigationForUser = (user: CurrentHubUser) => {
  if (user.role === HUMAN_RESOURCE_ROLE) return ["Employee Records"];
  if (user.role === BUYER_ROLE) return ["Buyer Workspace", "Stock Orders", "Store Specials", "Our Catalogue"];
  if (user.role === BRANCH_STOCK_ROLE) return ["Stock Orders"];
  if (user.role === SALES_TILLS_ROLE) return ["Sales / Tills"];
  let workspaceAccess: string[] = [];
  if (Array.isArray(user.workspace_access)) workspaceAccess = user.workspace_access;
  else {
    try {
      const parsed = JSON.parse(user.workspace_access || "[]");
      workspaceAccess = Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {}
  }
  const accessAdmin = ["Owner / Admin", "Developer / Technical Admin"].includes(
      user.role || "",
    ),
    fullCompany = accessAdmin || user.access_scope === "Full company",
    wholesale = fullCompany || workspaceAccess.includes("Wholesale Division");
  return nav.filter((item) => {
    const employeeRecordsAccess =
      fullCompany ||
      ["Regional Manager", "Store Manager", "Department Manager"].includes(user.role || "") ||
      /(^|\b)(hr|human resources|people)(\b|$)/i.test(user.department || "");
    if (item === "Branch Intelligence") return canViewBranchIntelligence(user.role || "", user.access_scope || "");
    if (item === "System Control Centre" || item === "Rollout & Onboarding") return accessAdmin;
    if (item === "Employee Records") return employeeRecordsAccess;
    if (item === "Buyer Workspace") return fullCompany;
    if (item === "E-Commerce Control") return fullCompany;
    if (fullCompany) return true;
    if (item === "Sales / Tills") return ["Store Manager", "Regional Manager"].includes(user.role || "");
    if (item === "Stock Orders") return ["Regional Manager", "Store Manager", "Department Manager"].includes(user.role || "");
    if (item === "Wholesale Division") return wholesale;
    return !["Executive Overview", "Developments", "Approvals", "Reports"].includes(item);
  });
};
const roleAssignees = [
  "Muhammad",
  "Operations",
  "Property Team",
  "HR Manager",
  "Store Managers",
  "EXCO",
];
const urlBase64ToUint8Array = (value: string) => {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
};
export default function Home() {
  const [active, setActive] = useState("Executive Overview"),
    [tasks, setTasks] = useState<Task[]>([]),
    [workspaces, setWorkspaces] = useState<Workspace[]>([]),
    [teamMembers, setTeamMembers] = useState<TeamMember[]>([]),
    [emailDeliveryReady, setEmailDeliveryReady] = useState(false),
    [currentUser, setCurrentUser] = useState<CurrentHubUser>({ name: "User", email: "" }),
    [notifications, setNotifications] = useState<HubNotification[]>([]),
    [notificationsOpen, setNotificationsOpen] = useState(false),
    [popupNotification, setPopupNotification] = useState<{ title: string; message: string } | null>(null),
    [loading, setLoading] = useState(true),
    [mode, setMode] = useState<"table" | "board">("table"),
    [search, setSearch] = useState(""),
    [open, setOpen] = useState(false),
    [mainTaskSaving, setMainTaskSaving] = useState(false),
    [selected, setSelected] = useState<Task | null>(null),
    [deleteConfirmTask, setDeleteConfirmTask] = useState<Task | null>(null),
    [deleteBusy, setDeleteBusy] = useState(false),
    [comments, setComments] = useState<Comment[]>([]),
    [files, setFiles] = useState<Attachment[]>([]),
    [taskChecklist, setTaskChecklist] = useState<TaskChecklistItem[]>([]),
    [taskActivity, setTaskActivity] = useState<TaskActivityEntry[]>([]),
    [newChecklistItem, setNewChecklistItem] = useState(""),
    [taskControlsBusy, setTaskControlsBusy] = useState(false),
    [taskControlsError, setTaskControlsError] = useState(""),
    [comment, setComment] = useState(""),
    [teamOpen, setTeamOpen] = useState(false),
    [workspaceOpen, setWorkspaceOpen] = useState(false),
    [workspaceTarget, setWorkspaceTarget] = useState(""),
    [workspaceCreate, setWorkspaceCreate] = useState(false),
    [returnWorkspaceAfterTask, setReturnWorkspaceAfterTask] = useState(""),
    [sidekickOpen, setSidekickOpen] = useState(false),
    [mobileNavOpen, setMobileNavOpen] = useState(false),
    [quickActionsOpen, setQuickActionsOpen] = useState(false),
    [photoTaskPickerOpen, setPhotoTaskPickerOpen] = useState(false),
    [quickPhotoUploading, setQuickPhotoUploading] = useState(false),
    [quickWorkflow, setQuickWorkflow] = useState<QuickWorkflowKind | null>(null),
    [quickWorkflowSaving, setQuickWorkflowSaving] = useState(false),
    [quickWorkflowFile, setQuickWorkflowFile] = useState<File | null>(null),
    [quickWorkflowForm, setQuickWorkflowForm] = useState({
      workspace: "", department: "", incidentType: "", eventDateTime: "",
      description: "", estimatedLoss: "", responsiblePerson: "", correctiveAction: "",
      managerSignoff: "", category: "", requirement: "", reason: "", estimatedCost: "",
      supplierQuote: "", urgency: "Normal", countDate: "", countedBy: "", varianceNotes: "",
      supervisorSignoff: "", auditArea: "", auditScore: "", findings: "", dueDate: "",
      auditResponsible: "", auditManagerSignoff: "",
    }),
    [toast, setToast] = useState(""),
    [accessDenied, setAccessDenied] = useState(false);
  const [inviteResult, setInviteResult] = useState<HubInvitation | null>(null);
  const [memberDraft, setMemberDraft] = useState({
    name: "",
    email: "",
    role: "Member / Contributor",
    department: "Operations",
    access_scope: "Assigned workspace",
    workspace_access: [] as string[],
  });
  const [memberError, setMemberError] = useState("");
  const [editingMemberEmail, setEditingMemberEmail] = useState("");
  const [memberSaving, setMemberSaving] = useState(false);
  const [memberSuccess, setMemberSuccess] = useState("");
  const upload = useRef<HTMLInputElement>(null);
  const quickPhotoInput = useRef<HTMLInputElement>(null);
  const quickPhotoTarget = useRef<Task | null>(null);
  const memberForm = useRef<HTMLDivElement>(null);
  const memberList = useRef<HTMLDivElement>(null);
  const notificationIds = useRef<Set<number>>(new Set());
  const notificationSyncReady = useRef(false);
  const pushReady = useRef(false);
  const taskAlertsAllowed = useRef(true);
  const popupTimer = useRef<number | null>(null);
  const lastPopup = useRef<{ key: string; at: number }>({ key: "", at: 0 });
  const suppressedTaskPopupTitles = useRef<Map<string, number>>(new Map());
  const [draft, setDraft] = useState({
    title: "",
    project: "Wholesale Division",
    owner: "Muhammad",
    assignee: "Muhammad",
    assignee_email: "",
    due: "2026-08-20",
    priority: "Medium" as Task["priority"],
    status: "Not started" as Status,
    task_type: "General",
    task_group: "Store Tasks",
    description: "",
  });
  const showTaskPopup = (title: string, message: string) => {
    const now = Date.now();
    const normalizedTitle = title.trim().toLowerCase();
    for (const [taskTitle, until] of suppressedTaskPopupTitles.current) {
      if (until < now) suppressedTaskPopupTitles.current.delete(taskTitle);
      else if (normalizedTitle.includes(taskTitle)) return;
    }
    const key = `${normalizedTitle}|${message.trim().toLowerCase()}`;
    if (lastPopup.current.key === key && now - lastPopup.current.at < 15000) return;
    lastPopup.current = { key, at: now };
    setPopupNotification({ title, message });
    if (popupTimer.current) window.clearTimeout(popupTimer.current);
    popupTimer.current = window.setTimeout(() => setPopupNotification(null), 8000);
  };
  const applyNotificationSnapshot = async (items: HubNotification[], announce: boolean) => {
    const unreadItems = items.filter((item) => !item.read_at);
    if (announce && notificationSyncReady.current) {
      const fresh = unreadItems.filter((item) => !notificationIds.current.has(item.id));
      if (fresh.length) {
        const newest = fresh[0];
        showTaskPopup(newest.title, newest.message);
        if (
          "Notification" in window &&
          Notification.permission === "granted" &&
          !pushReady.current &&
          "serviceWorker" in navigator
        ) {
          const registration = await navigator.serviceWorker.ready;
          await registration.showNotification(newest.title, {
            body: newest.message,
            icon: "/powerbuild-app-icon-192.png",
            badge: "/powerbuild-app-icon-192.png",
            tag: `task-${newest.task_id}`,
            data: { taskId: newest.task_id, url: "/" },
          });
        }
      }
    }
    notificationIds.current = new Set(items.map((item) => item.id));
    notificationSyncReady.current = true;
    setNotifications(items);
  };
  const loadNotifications = async () => {
    const r = await fetch("/api/notifications");
    if (r.ok) {
      const j = await r.json();
      await applyNotificationSnapshot(j.notifications || [], true);
    }
  };
  const load = async () => {
    try {
      const [r, n] = await Promise.all([
        fetch("/api/tasks"),
        fetch("/api/notifications"),
      ]);
      const [j, nj] = await Promise.all([r.json(), n.json()]);
      setTasks(j.tasks || []);
      await applyNotificationSnapshot(nj.notifications || [], false);
    } finally {
      setLoading(false);
    }
  };
  const loadTeam = async () => {
    const r = await fetch("/api/team");
    if (!r.ok) {
      setAccessDenied(r.status === 401 || r.status === 403);
      return;
    }
    setAccessDenied(false);
    const j = await r.json();
    setTeamMembers(j.members || []);
    setEmailDeliveryReady(Boolean(j.email_delivery_ready));
    if (j.current_user) {
      const hrOnly = j.current_user.role === HUMAN_RESOURCE_ROLE;
      const buyerOnly = j.current_user.role === BUYER_ROLE;
      const branchStockOnly = j.current_user.role === BRANCH_STOCK_ROLE;
      const restrictedOnly = hrOnly || buyerOnly || branchStockOnly;
      taskAlertsAllowed.current = !restrictedOnly;
      setCurrentUser(j.current_user);
      if (restrictedOnly) {
        setNotifications([]);
        notificationIds.current = new Set();
        notificationSyncReady.current = false;
        setNotificationsOpen(false);
        setPopupNotification(null);
        const badgeNavigator = navigator as Navigator & {
          clearAppBadge?: () => Promise<void>;
        };
        void badgeNavigator.clearAppBadge?.();
        document.title = "PowerBuild Hub";
      }
      const allowedNavigation = navigationForUser(j.current_user);
      setActive((current) =>
        allowedNavigation.includes(current)
          ? current
          : allowedNavigation[0] || "My Work",
      );
    }
  };
  const loadWorkspaces = async () => {
    const r = await fetch("/api/workspaces");
    if (!r.ok) return;
    const j = await r.json();
    setWorkspaces(j.workspaces || []);
  };
  const flash = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(""), 2300);
  };
  const enableTaskAlerts = async (requestPermission = true) => {
    if (!taskAlertsAllowed.current) return false;
    if (!("serviceWorker" in navigator)) {
      if (requestPermission) flash("This device cannot run background Hub alerts.");
      return false;
    }

    // Register the service worker even before notification permission. This is
    // important for Safari Home Screen web apps because the worker owns the
    // background push event and home-screen badge update.
    try {
      await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    } catch (error) {
      console.error("Service worker registration failed", error);
      if (requestPermission) flash("Could not prepare background Hub alerts.");
      return false;
    }

    if (!("Notification" in window) || !("PushManager" in window)) {
      if (requestPermission) flash("Open the Hub from its Home Screen app icon to receive background alerts.");
      return false;
    }

    let permission = Notification.permission;
    if (permission === "default" && requestPermission) {
      permission = await Notification.requestPermission();
    }
    if (permission !== "granted") {
      if (requestPermission && permission === "denied")
        flash("Task alerts were not allowed on this device. In-Hub popups and counts will still work.");
      return false;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        const keyResponse = await fetch("/api/push/public-key");
        if (!keyResponse.ok) throw new Error("Push key is unavailable");
        const { publicKey } = await keyResponse.json();
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
        });
      }
      const serialized = subscription.toJSON();
      const save = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(serialized),
      });
      if (!save.ok) throw new Error("Unable to save push subscription");
      pushReady.current = true;

      const unreadCount = notifications.filter((item) => !item.read_at).length;
      const badgeNavigator = navigator as Navigator & {
        setAppBadge?: (count?: number) => Promise<void>;
        clearAppBadge?: () => Promise<void>;
      };
      if (unreadCount > 0) await badgeNavigator.setAppBadge?.(unreadCount);
      else await badgeNavigator.clearAppBadge?.();

      if (requestPermission) flash("Background task alerts and app badge are on.");
      void registration.update();
      return true;
    } catch (error) {
      console.error(error);
      pushReady.current = false;
      if (requestPermission) flash("Could not activate background task alerts on this device.");
      return false;
    }
  };
  useEffect(() => {
    const enableFromOnboarding = () => {
      void enableTaskAlerts(true).finally(() => {
        window.dispatchEvent(
          new Event("powerbuild-notifications-updated"),
        );
      });
    };

    window.addEventListener(
      "powerbuild-enable-notifications",
      enableFromOnboarding,
    );

    return () =>
      window.removeEventListener(
        "powerbuild-enable-notifications",
        enableFromOnboarding,
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onServiceWorkerMessage = (event: MessageEvent) => {
      if (!taskAlertsAllowed.current) return;
      if (event.data?.type === "hub-push-notification") {
        const item = event.data.notification || {};
        showTaskPopup(item.title || "New task", item.body || "A task was assigned to you.");
        void loadNotifications();
      }
      if (event.data?.type === "hub-open-inbox") setNotificationsOpen(true);
    };
    navigator.serviceWorker?.addEventListener("message", onServiceWorkerMessage);
    const starter = window.setTimeout(() => {
      void loadTeam()
        .then(async () => {
          if (!taskAlertsAllowed.current) {
            setTasks([]);
            setWorkspaces([]);
            setLoading(false);
            return;
          }
          await Promise.all([load(), loadWorkspaces()]);

          // Ordinary Hub users keep the service worker / task alert behaviour.
          if ("serviceWorker" in navigator)
            void navigator.serviceWorker.register("/sw.js", { scope: "/" }).then((registration) => registration.update());

          if ("Notification" in window && Notification.permission === "granted")
            void enableTaskAlerts(false);
        })
        .catch(() => setLoading(false));
    }, 0);

    // Do not automatically trigger the browser/system notification permission prompt.
    // The Hub only asks for notification permission after the user explicitly chooses
    // to enable alerts from the app. This avoids showing the technical web origin
    // unexpectedly during normal Hub use.

    const timer = window.setInterval(() => { if (taskAlertsAllowed.current) void loadNotifications(); }, 10000);
    return () => {
      window.clearTimeout(starter);
      window.clearInterval(timer);
      if (popupTimer.current) window.clearTimeout(popupTimer.current);
      navigator.serviceWorker?.removeEventListener("message", onServiceWorkerMessage);
    };
  }, []);
  useEffect(() => {
    const count = notifications.filter((item) => !item.read_at).length;
    const badgeNavigator = navigator as Navigator & {
      setAppBadge?: (count?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    document.title = count > 0 ? `(${count}) PowerBuild Hub` : "PowerBuild Hub";
    if (count > 0) void badgeNavigator.setAppBadge?.(count);
    else void badgeNavigator.clearAppBadge?.();
  }, [notifications]);
  const hrOnlyAccess = currentUser.role === HUMAN_RESOURCE_ROLE,
    buyerOnlyAccess = currentUser.role === BUYER_ROLE,
    branchStockOnlyAccess = currentUser.role === BRANCH_STOCK_ROLE,
    restrictedOperationsAccess = buyerOnlyAccess || branchStockOnlyAccess,
    canManageTeam = ["Owner / Admin", "Developer / Technical Admin"].includes(
      currentUser.role || "",
    ),
    fullCompanyNavigation =
      canManageTeam || currentUser.access_scope === "Full company",
    readOnlyAccess =
      currentUser.role === "Read only" || currentUser.access_scope === "Read only",
    availableNav = navigationForUser(currentUser),
    sidebarNavigation = hrOnlyAccess
      ? ["Employee Records"]
      : buyerOnlyAccess
        ? ["Buyer Workspace", "Stock Orders", "Store Specials", "Our Catalogue"]
        : branchStockOnlyAccess
          ? ["Stock Orders"]
        : fullCompanyNavigation
        ? nav.filter(
            (item) =>
              !["System Control Centre", "Rollout & Onboarding"].includes(item) ||
              canManageTeam,
          )
        : availableNav;
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("view");
    const saved = window.localStorage.getItem("powerbuild-active-view");
    const target =
      requested && nav.includes(requested)
        ? requested
        : saved && nav.includes(saved)
          ? saved
          : "";
    if (!target) return;
    const timer = window.setTimeout(() => setActive(target), 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (nav.includes(active)) window.localStorage.setItem("powerbuild-active-view", active);
  }, [active]);
  useEffect(() => {
    if (loading || !currentUser.email || !availableNav.length || availableNav.includes(active)) return;
    const timer = window.setTimeout(() => setActive(availableNav[0]), 0);
    return () => window.clearTimeout(timer);
  }, [active, availableNav, currentUser.email, loading]);
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("invite");
    if (!token) return;
    const accept = async () => {
      const response = await fetch("/api/team/accept", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (response.ok) {
        await loadTeam();
        flash("Invitation accepted — welcome to the Maliks Group Hub");
        const url = new URL(window.location.href);
        url.searchParams.delete("invite");
        window.history.replaceState({}, "", `${url.pathname}${url.search}`);
      }
    };
    void accept();
  }, []);
  const shown = useMemo(
    () =>
      tasks.filter((x) => {
        const hay = (
          x.title +
          " " +
          x.project +
          " " +
          x.owner +
          " " +
          x.assignee +
          " " +
          (x.assignee_email || "") +
          " " +
          (x.task_type || "") +
          " " +
          (x.task_group || "")
        ).toLowerCase();
        const view =
          active === "Executive Overview" || active === "Reports"
            ? true
            : active === "My Work"
              ? Boolean(
                  (currentUser.email &&
                    x.assignee_email?.toLowerCase() ===
                      currentUser.email.toLowerCase()) ||
                    hay.includes(currentUser.name.toLowerCase()) ||
                    hay.includes("muhammad"),
                )
              : active === "Store Operations"
                ? !hay.includes("wholesale")
                : active === "Wholesale Division"
                  ? hay.includes("wholesale")
                  : active === "Developments"
                    ? ["sungate", "midway", "new store"].some((v) =>
                        hay.includes(v),
                      )
                    : active === "Financials & P&L"
                      ? true
                      : active === "Receiving & Dispatch"
                        ? ["receiving", "dispatch"].some((v) => hay.includes(v))
                        : active === "Approvals"
                          ? x.status === "Complete" &&
                            x.approval_status === "Awaiting approval"
                          : true;
        return view && hay.includes(search.toLowerCase());
      }),
    [tasks, search, active, currentUser],
  );
  const viewCopy: Record<string, string> = {
    "Executive Overview":
      "Master dashboard rolling up all stores, DC, Head Office and Wholesale.",
    "Branch Intelligence": "Central branch performance, reporting periods and trading-system connections.",
    "My Work": `Tasks assigned to or owned by ${currentUser.name}.`,
    "Store Operations": "Operational actions across the store network.",
    "Store Audits": "Digital branch audits with scoring, evidence and corrective-action tracking.",
    "Daily Checklists": "Daily manager opening-to-closing compliance and exception control.",
    "Store Ranking": "Executive operational ranking across the store network.",
    "E-Commerce Control": "Manage B2C retail and B2B wholesale online products, pricing, trade accounts and incoming orders.",
    "Employee Records": "Store employee files, daily attendance, lateness and disciplinary warning history.",
    "Buyer Workspace": "Purchase orders, suppliers, quote comparison, supplier sending, delivery follow-through and Excel buying packs.",
    "Stock Orders": "Branch replenishment orders sent to the Head Office warehouse buyer for confirmation, picking and dispatch.",
    "Wholesale Division": "Wholesale projects, targets and assigned actions.",
    Developments: "New-store, relocation and expansion budgets, costs and opening readiness.",
    "Financials & P&L":
      "Monthly P&L reporting for every store, DC, Head Office and Wholesale.",
    "Receiving & Dispatch":
      "Warehouse receiving and dispatch responsibilities.",
    "SOP & Manuals": "Controlled procedures, AI workflows and checklists.",
    Approvals: "Completed tasks awaiting management approval.",
    Reports: "Group-wide task and completion reporting.",
    "Our Catalogue": "PowerBuild group product catalogue, codes, pictures and descriptions.",
    "System Control Centre": "Owner-only system health, access control, audit activity, errors, backups and launch readiness.",
    "Rollout & Onboarding": "Track installation, notification setup, access confirmation and onboarding completion for every Hub user.",
  };
  const add = async () => {
    if (!draft.title.trim() || mainTaskSaving) return;
    const createdTitle = draft.title.trim().toLowerCase();
    suppressedTaskPopupTitles.current.set(createdTitle, Date.now() + 15000);
    setMainTaskSaving(true);
    try {
      const r = await fetch("/api/tasks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result = await r.json().catch(() => ({}));
      if (!r.ok) {
        suppressedTaskPopupTitles.current.delete(createdTitle);
        flash(result.error || "Task could not be created");
        return;
      }
      setOpen(false);
      setDraft({ ...draft, title: "", description: "" });
      if (result.task) setTasks((current) => [result.task, ...current.filter((item) => item.id !== result.task.id)]);
      void load();
      flash("Task created");
    } finally {
      setMainTaskSaving(false);
    }
  };
  const status = async (id: number, value: Status) => {
    const current = tasks.find((item) => item.id === id);
    const nextApproval =
      value === "Complete"
        ? "Awaiting approval"
        : value === "Returned"
          ? "Returned to work"
          : "";
    setTasks((items) =>
      items.map((item) =>
        item.id === id
          ? { ...item, status: value, approval_status: nextApproval }
          : item,
      ),
    );
    const response = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: value }),
    });
    if (!response.ok) {
      const j = await response.json().catch(() => ({}));
      flash(j.error || "Could not update task status");
      await load();
      if (current) setSelected((item) => (item?.id === id ? current : item));
      return;
    }
    const result = await response.json();
    if (result.task) {
      setTasks((items) =>
        items.map((item) => (item.id === id ? result.task : item)),
      );
      setSelected((item) => (item?.id === id ? result.task : item));
    }
    if (selected?.id === id && result.task) void detail(result.task);
    if (value === "Complete") flash("Task completed and sent to Approvals");
  };
  const approveTask = async (id: number) => {
    const response = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ approval_action: "approve" }),
    });
    if (!response.ok) {
      flash("This task could not be approved");
      await load();
      return;
    }
    const result = await response.json();
    if (result.task) {
      setTasks((items) =>
        items.map((item) => (item.id === id ? result.task : item)),
      );
      setSelected((item) => (item?.id === id ? result.task : item));
    }
    void loadNotifications();
    if (selected?.id === id && result.task) void detail(result.task);
    flash("Task approved");
  };
  const returnTaskToWork = async (id: number) => {
    const reason = window.prompt("Reason for returning this task for correction:");
    if (reason === null) return;
    if (reason.trim().length < 5) { flash("Enter a reason of at least 5 characters."); return; }
    const response = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ approval_action: "return", reason: reason.trim() }),
    });
    if (!response.ok) {
      flash("This task could not be returned to work");
      await load();
      return;
    }
    const result = await response.json();
    if (result.task) {
      setTasks((items) =>
        items.map((item) => (item.id === id ? result.task : item)),
      );
      setSelected((item) => (item?.id === id ? result.task : item));
    }
    void loadNotifications();
    if (selected?.id === id && result.task) void detail(result.task);
    flash(`Task returned to work at ${result.task?.project || "the workspace"}`);
  };
  const rejectTask = async (id: number) => {
    const reason = window.prompt("State the reason this task is rejected:");
    if (reason === null) return;
    if (reason.trim().length < 5) { flash("Enter a rejection reason of at least 5 characters."); return; }
    const response = await fetch(`/api/tasks/${id}`, {
      method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ approval_action: "reject", reason: reason.trim() }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      flash(data.error || "Task could not be rejected."); return;
    }
    const data = await response.json();
    if (data.task) {
      setTasks((current) => current.map((task) => task.id === id ? data.task : task));
      if (selected?.id === id) void detail(data.task);
    }
    void loadNotifications();
    flash("Task rejected and returned for correction.");
  };
  const updateTaskAssignee = async (task: Task, value: string) => {
    const member = value.startsWith("member:")
      ? teamMembers.find((m) => m.email === value.slice(7))
      : undefined;
    const assignee = member ? member.name : value.slice(5);
    const assigneeEmail = member?.email || "";
    const updated = {
      ...task,
      assignee,
      assignee_email: assigneeEmail,
    };
    setTasks((current) =>
      current.map((item) => (item.id === task.id ? updated : item)),
    );
    setSelected(updated);
    await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        assignee,
        assignee_email: assigneeEmail,
      }),
    });
    await loadNotifications();
    flash(member ? `Assigned to ${member.name}` : `Assigned to ${assignee}`);
  };
  const detail = async (t: Task) => {
    setSelected(t);
    setTaskControlsError("");
    try {
      const [r, controls] = await Promise.all([
        fetch(`/api/tasks/${t.id}`),
        fetch(`/api/tasks/${t.id}/checklist`),
      ]);
      const j = await r.json();
      if (!r.ok || !j.task) throw new Error(j.error || "Task could not load.");
      setSelected(j.task);
      setComments(j.comments || []);
      setFiles(j.attachments || []);
      if (!controls.ok) {
        const message = await controls.json().catch(() => ({}));
        throw new Error(message.error || "Checklist and activity history could not load.");
      }
      const data = await controls.json();
      setTaskChecklist(data.checklist || []);
      setTaskActivity(data.activity || []);
    } catch (e) {
      setTaskControlsError(e instanceof Error ? e.message : "Task details could not load.");
    }
  };
  const updateChecklist = async (payload: Record<string, unknown>) => {
    if (!selected || taskControlsBusy || readOnlyAccess) return;
    setTaskControlsBusy(true);
    setTaskControlsError("");
    try {
      const response = await fetch(`/api/tasks/${selected.id}/checklist`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Checklist could not be updated.");
      setTaskChecklist(data.checklist || []);
      setTaskActivity(data.activity || []);
      if (payload.action === "add") setNewChecklistItem("");
    } catch (e) {
      setTaskControlsError(e instanceof Error ? e.message : "Checklist update failed.");
    } finally {
      setTaskControlsBusy(false);
    }
  };
  const closeTaskDetail = () => {
    setSelected(null);
    setComments([]);
    setFiles([]);
    setTaskChecklist([]);
    setTaskActivity([]);
    setNewChecklistItem("");
    setTaskControlsError("");
    if (returnWorkspaceAfterTask) {
      setWorkspaceTarget(returnWorkspaceAfterTask);
      setWorkspaceCreate(false);
      setWorkspaceOpen(true);
      setReturnWorkspaceAfterTask("");
    }
  };
  const addComment = async () => {
    if (!selected || !comment.trim()) return;
    const r = await fetch(`/api/tasks/${selected.id}/comments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body: comment }),
    });
    if (r.ok) {
      setComment("");
      detail(selected);
    }
  };
  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!selected || !f) return;
    const fd = new FormData();
    fd.append("file", f);
    const r = await fetch(`/api/tasks/${selected.id}/attachments`, {
      method: "POST",
      body: fd,
    });
    if (r.ok) {
      detail(selected);
      flash("File attached to task");
    } else flash("Upload failed");
  };
  const deleteTask = async (task: Task) => {
    setDeleteBusy(true);
    try {
      const r = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        flash(j.error || "Task could not be deleted");
        return;
      }

      setTasks((current) => current.filter((item) => item.id !== task.id));
      setNotifications((current) =>
        current.filter((item) => item.task_id !== task.id),
      );
      setDeleteConfirmTask(null);
      closeTaskDetail();
      flash("Task deleted");
    } finally {
      setDeleteBusy(false);
    }
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(location.origin);
    flash("Hub link copied");
  };
  const copyInvitation = async (invitation: HubInvitation) => {
    await navigator.clipboard.writeText(invitation.invite_url);
    flash(`Invitation link copied for ${invitation.name}`);
  };
  const emailInvitation = (invitation: HubInvitation) => {
    const subject = "You are invited to the Maliks Group Hub";
    const body = `Hi ${invitation.name},\n\nYou have been invited to the Maliks Group Hub as ${invitation.role} for ${invitation.department}.\n\nOpen your secure invitation:\n${invitation.invite_url}\n\nSign in using ${invitation.email}. Once inside, select Install Hub to add it to your phone or computer.\n\nMaliks Group Hub`;
    window.location.href = `mailto:${encodeURIComponent(invitation.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };
  const createInvitation = async (
    member: Pick<TeamMember, "name" | "email" | "role" | "department"> & {
      access_scope?: string;
      workspace_access?: string | string[];
    },
  ) => {
    setMemberError("");
    const workspaceAccess = Array.isArray(member.workspace_access)
      ? member.workspace_access
      : (() => {
          try {
            return JSON.parse(member.workspace_access || "[]") as string[];
          } catch {
            return [];
          }
        })();
    const r = await fetch("/api/team", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...member, workspace_access: workspaceAccess }),
    });
    const j = await r.json();
    if (!r.ok) {
      setMemberError(j.error || "The team member could not be added.");
      return null;
    }
    setInviteResult(j.invitation || null);
    await loadTeam();
    if (j.invitation?.delivery === "sent")
      flash(`Invitation emailed to ${member.email}`);
    else flash("Invitation created and ready to send");
    return j.invitation as HubInvitation;
  };
  const addMember = async () => {
    if (editingMemberEmail) {
      if (memberSaving) return;
      setMemberError("");
      setMemberSuccess("");
      setMemberSaving(true);
      try {
        const response = await fetch("/api/team", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...memberDraft, email: editingMemberEmail }),
        });
        const result = await response.json();
        if (!response.ok) {
          setMemberError(result.error || "The access settings could not be saved.");
          return;
        }
        if (result.member)
          setTeamMembers((members) =>
            members.map((member) =>
              member.email.toLowerCase() === editingMemberEmail.toLowerCase()
                ? result.member
                : member,
            ),
          );
        const savedName = memberDraft.name || editingMemberEmail;
        setMemberSuccess(
          `${savedName} access saved: ${memberDraft.access_scope}${
            memberDraft.workspace_access.length
              ? ` · ${memberDraft.workspace_access.join(", ")}`
              : ""
          }`,
        );
        setEditingMemberEmail("");
        setMemberDraft({
          name: "",
          email: "",
          role: "Member / Contributor",
          department: "Operations",
          access_scope: "Assigned workspace",
          workspace_access: [],
        });
        window.requestAnimationFrame(() => {
          memberList.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        void loadTeam();
        flash("Access saved successfully");
      } catch {
        setMemberError("The Hub could not confirm the save. Please try once more.");
      } finally {
        setMemberSaving(false);
      }
      return;
    }
    const invitation = await createInvitation(memberDraft);
    if (!invitation) return;
    setMemberDraft({
      name: "",
      email: "",
      role: "Member / Contributor",
      department: "Operations",
      access_scope: "Assigned workspace",
      workspace_access: [],
    });
  };
  const editMemberAccess = (member: TeamMember) => {
    let workspaceAccess: string[] = [];
    if (Array.isArray(member.workspace_access)) workspaceAccess = member.workspace_access;
    else {
      try {
        workspaceAccess = JSON.parse(member.workspace_access || "[]") as string[];
      } catch {}
    }
    setEditingMemberEmail(member.email);
    setMemberDraft({
      name: member.name,
      email: member.email,
      role: member.role,
      department: member.department,
      access_scope: member.access_scope || "Assigned workspace",
      workspace_access: workspaceAccess,
    });
    setMemberError("");
    setMemberSuccess("");
    window.requestAnimationFrame(() => {
      memberForm.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  const setDraftAssignee = (value: string) => {
    if (value.startsWith("member:")) {
      const email = value.slice(7);
      const member = teamMembers.find((m) => m.email === email);
      if (member)
        setDraft({
          ...draft,
          assignee: member.name,
          assignee_email: member.email,
        });
      return;
    }
    setDraft({ ...draft, assignee: value.slice(5), assignee_email: "" });
  };
  // Open notifications without waiting on the mark-as-read network request.
  // The task detail panel is visible immediately using the already loaded task.
  const openNotification = (item: HubNotification) => {
    setNotificationsOpen(false);
    setNotifications((current) =>
      current.map((entry) =>
        entry.id === item.id
          ? { ...entry, read_at: entry.read_at || new Date().toISOString() }
          : entry,
      ),
    );
    void fetch("/api/notifications", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: item.id }),
    })
      .then((response) => {
        if (!response.ok) throw new Error("Unable to mark notification as read");
        return loadNotifications();
      })
      .catch(() => {
        // A failed read receipt must not block opening the task.
        void loadNotifications().catch(() => {});
      });

    if (item.notification_type === "EmployeeAttendance") {
      setActive("Employee Records");
      setSearch("");
      return;
    }
    if (
      item.notification_type === "StoreSpecialUpcoming" ||
      item.notification_type === "StoreSpecialStarted"
    ) {
      setActive("Store Specials");
      setSearch("");
      return;
    }
    if (
      item.notification_type === "PromotionPlanningOpened" ||
      item.notification_type === "PromotionPlanningReminder"
    ) {
      setActive("Store Specials");
      setSearch("");
      window.setTimeout(() => window.dispatchEvent(new Event("open-promotion-planning")), 0);
      return;
    }
    if (item.notification_type === "OnboardingReminder") {
      window.setTimeout(
        () => window.dispatchEvent(new Event("open-onboarding-setup")),
        0,
      );
      return;
    }
    const task = tasks.find((t) => t.id === item.task_id);
    setReturnWorkspaceAfterTask("");
    if (task) {
      // detail() shows the cached task immediately and refreshes it afterward.
      void detail(task).catch(() => {
        flash("Task opened, but its latest details could not be refreshed.");
      });
    } else if (Number.isSafeInteger(item.task_id) && item.task_id > 0) {
      // Notifications can reference tasks absent from the currently loaded list.
      void fetch(`/api/tasks/${item.task_id}`)
        .then(async (response) => {
          if (!response.ok) throw new Error("Task unavailable");
          const data = await response.json();
          if (!data.task) throw new Error("Task unavailable");
          setSelected(data.task as Task);
          setComments(data.comments || []);
          setFiles(data.attachments || []);
        })
        .catch(() => flash("This task could not be opened. Check its access or status."));
    } else {
      flash("This notification does not link to an available task.");
    }
  };
  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    await loadNotifications();
  };
  const openComposer = () => {
    setMobileNavOpen(false);
    setSidekickOpen(false);
    setQuickActionsOpen(false);
    const context: Record<
      string,
      { project: string; task_type: string; task_group: string }
    > = {
      "Wholesale Division": {
        project: "Wholesale Division",
        task_type: "Sales",
        task_group: "Store Tasks",
      },
      Developments: {
        project: "Power Build Midway",
        task_type: "Operations",
        task_group: "Store Tasks",
      },
      "Financials & P&L": {
        project: "Head Office",
        task_type: "CAPEX",
        task_group: "Regional Tasks",
      },
      "Receiving & Dispatch": {
        project: "Power Build Warehouse",
        task_type: "Receiving",
        task_group: "Store Tasks",
      },
      "Store Operations": {
        project: "Power Build Warehouse",
        task_type: "Operations",
        task_group: "Store Tasks",
      },
      Approvals: {
        project: "Head Office",
        task_type: "General",
        task_group: "Regional Tasks",
      },
    };
    setDraft((current) => ({ ...current, ...(context[active] || {}) }));
    setOpen(true);
  };
  const quickDueDate = () => {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return date.toISOString().slice(0, 10);
  };
  const quickDefaultWorkspace = (preferred?: string) => {
    if (preferred && workspaces.some((workspace) => workspace.name === preferred)) return preferred;
    const store = workspaces.find((workspace) => workspace.type === "Store");
    return store?.name || workspaces[0]?.name || draft.project;
  };
  const openStructuredWorkflow = (kind: QuickWorkflowKind) => {
    if (readOnlyAccess) {
      flash("Your Hub access is read only");
      return;
    }
    const now = new Date();
    const localDateTime = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setQuickWorkflowForm({
      workspace: quickDefaultWorkspace(kind === "capex" ? "Head Office" : undefined),
      department: "",
      incidentType: "",
      eventDateTime: localDateTime,
      description: "",
      estimatedLoss: "",
      responsiblePerson: "",
      correctiveAction: "",
      managerSignoff: currentUser.name || "",
      category: "",
      requirement: "",
      reason: "",
      estimatedCost: "",
      supplierQuote: "",
      urgency: "Normal",
      countDate: new Date().toISOString().slice(0, 10),
      countedBy: currentUser.name || "",
      varianceNotes: "",
      supervisorSignoff: "",
      auditArea: "",
      auditScore: "",
      findings: "",
      dueDate: quickDueDate(),
      auditResponsible: "",
      auditManagerSignoff: currentUser.name || "",
    });
    setQuickWorkflowFile(null);
    setQuickActionsOpen(false);
    setQuickWorkflow(kind);
  };
  const updateQuickWorkflowField = (field: string, value: string) =>
    setQuickWorkflowForm((current) => ({ ...current, [field]: value }));
  const submitQuickWorkflow = async () => {
    if (!quickWorkflow || quickWorkflowSaving) return;
    const f = quickWorkflowForm;
    let title = "";
    let taskType = "General";
    let taskGroup = "Store Tasks";
    let priority: Task["priority"] = "Medium";
    let description = "";
    let due = f.dueDate || quickDueDate();

    if (quickWorkflow === "incident") {
      if (!f.workspace || !f.incidentType || !f.description.trim()) {
        flash("Complete the store, incident type and description");
        return;
      }
      title = `Incident: ${f.incidentType}`;
      taskType = "Incident";
      priority = "High";
      description = [
        `INCIDENT REPORT`, `Store: ${f.workspace}`, `Department: ${f.department || "Not specified"}`,
        `Incident type: ${f.incidentType}`, `Date / time: ${f.eventDateTime || "Not specified"}`,
        `Description: ${f.description}`, `Estimated loss: ${f.estimatedLoss || "R0 / Not stated"}`,
        `Responsible / involved: ${f.responsiblePerson || "Not specified"}`,
        `Corrective action: ${f.correctiveAction || "To be assigned"}`,
        `Manager sign-off: ${f.managerSignoff || currentUser.name || "Pending"}`,
      ].join("\n");
    } else if (quickWorkflow === "capex") {
      if (!f.workspace || !f.category || !f.requirement.trim() || !f.reason.trim()) {
        flash("Complete the workspace, category, requirement and reason");
        return;
      }
      title = `CAPEX: ${f.requirement}`;
      taskType = "CAPEX";
      taskGroup = "Regional Tasks";
      priority = f.urgency === "Urgent" ? "High" : "Medium";
      description = [
        `CAPEX REQUEST`, `Store / workspace: ${f.workspace}`, `Category: ${f.category}`,
        `Item / work required: ${f.requirement}`, `Operational reason: ${f.reason}`,
        `Estimated cost: ${f.estimatedCost || "Not stated"}`, `Supplier / quotation: ${f.supplierQuote || "Not supplied"}`,
        `Urgency: ${f.urgency}`, `Requested by: ${currentUser.name || "Hub user"}`,
      ].join("\n");
    } else if (quickWorkflow === "stock") {
      if (!f.workspace || !f.department || !f.countDate) {
        flash("Complete the store, department/category and count date");
        return;
      }
      title = `Stock count: ${f.department}`;
      taskType = "Stock";
      description = [
        `STOCK COUNT CONTROL`, `Store: ${f.workspace}`, `Department / category: ${f.department}`,
        `Count date: ${f.countDate}`, `Counted by: ${f.countedBy || currentUser.name || "Not specified"}`,
        `Variance notes: ${f.varianceNotes || "No variance notes entered"}`,
        `Supervisor sign-off: ${f.supervisorSignoff || "Pending"}`,
      ].join("\n");
      due = f.countDate;
    } else {
      if (!f.workspace || !f.auditArea || !f.findings.trim()) {
        flash("Complete the store, audit area and findings");
        return;
      }
      title = `Store audit: ${f.auditArea}`;
      taskType = "Audit";
      taskGroup = "Audit Tasks";
      priority = "High";
      description = [
        `STORE AUDIT`, `Store: ${f.workspace}`, `Department / area: ${f.auditArea}`,
        `Score: ${f.auditScore || "Not scored"}`, `Findings: ${f.findings}`,
        `Corrective action: ${f.correctiveAction || "To be assigned"}`,
        `Responsible person: ${f.auditResponsible || "Not assigned"}`, `Corrective action due: ${f.dueDate || "Not set"}`,
        `Manager sign-off: ${f.auditManagerSignoff || currentUser.name || "Pending"}`,
      ].join("\n");
    }

    setQuickWorkflowSaving(true);
    try {
      const payload = {
        ...draft,
        title,
        project: f.workspace,
        due,
        priority,
        status: "Not started" as Status,
        task_type: taskType,
        task_group: taskGroup,
        description,
      };
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.task) {
        flash(result.error || "The workflow record could not be created");
        return;
      }
      if (quickWorkflowFile) {
        const formData = new FormData();
        formData.append("file", quickWorkflowFile);
        await fetch(`/api/tasks/${result.task.id}/attachments`, { method: "POST", body: formData });
      }
      setTasks((current) => [result.task, ...current.filter((item) => item.id !== result.task.id)]);
      setQuickWorkflow(null);
      setQuickWorkflowFile(null);
      void load();
      flash(`${quickWorkflow === "incident" ? "Incident" : quickWorkflow === "capex" ? "CAPEX request" : quickWorkflow === "stock" ? "Stock count" : "Store audit"} created`);
    } finally {
      setQuickWorkflowSaving(false);
    }
  };
  const quickNavigate = (view: string) => {
    if (!availableNav.includes(view)) {
      flash("This section is not available for your access level");
      return;
    }
    setQuickActionsOpen(false);
    setSearch("");
    setActive(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const beginQuickPhoto = () => {
    if (readOnlyAccess) {
      flash("Your Hub access is read only");
      return;
    }
    const openTasks = tasks.filter((task) => task.status !== "Complete");
    if (!openTasks.length) {
      setQuickActionsOpen(false);
      flash("Create or open a task before adding photo evidence");
      return;
    }
    setQuickActionsOpen(false);
    setPhotoTaskPickerOpen(true);
  };
  const chooseQuickPhotoTask = (task: Task) => {
    quickPhotoTarget.current = task;
    setPhotoTaskPickerOpen(false);
    quickPhotoInput.current?.click();
  };
  const uploadQuickPhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const task = quickPhotoTarget.current;
    if (!file || !task) return;
    setQuickPhotoUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(`/api/tasks/${task.id}/attachments`, {
        method: "POST",
        body: form,
      });
      if (response.ok) flash(`Photo attached to ${task.title}`);
      else flash("Photo upload failed");
    } catch {
      flash("Photo upload failed");
    } finally {
      setQuickPhotoUploading(false);
      quickPhotoTarget.current = null;
      event.target.value = "";
    }
  };
  const quickPhotoTasks = [...tasks]
    .filter((task) => task.status !== "Complete")
    .sort((a, b) => (a.due || "9999-12-31").localeCompare(b.due || "9999-12-31"))
    .slice(0, 12);
  const workspaceNames = workspaces.map((w) => w.name);
  const selectedAssigneeValue = draft.assignee_email
    ? `member:${draft.assignee_email}`
    : `role:${draft.assignee}`;
  const unread = notifications.filter((n) => !n.read_at).length;
  const isStoreControlView = ["Store Audits", "Daily Checklists", "Store Ranking"].includes(active);
  const isEmployeeRecordsView = active === "Employee Records";
  const isBuyerWorkspaceView = active === "Buyer Workspace";
  const isStockOrdersView = active === "Stock Orders";
  const isStoreSpecialsView = active === "Store Specials";
  const isEcommerceControlView = active === "E-Commerce Control";
  const isSystemControlView = active === "System Control Centre";
  const isBranchIntelligenceView = active === "Branch Intelligence";
  const isRolloutOnboardingView = active === "Rollout & Onboarding";
  if (accessDenied)
    return (
      <main className="hubAccessGate">
        <section>
          <i>◆</i>
          <small>MALIKS GROUP HUB</small>
          <h1>Access invitation required</h1>
          <p>
            This signed-in email has not been approved for the company Hub.
            Ask the Hub owner to send an invitation with the correct access level.
          </p>
          <a href="/cdn-cgi/access/logout">Use another approved email</a>
        </section>
      </main>
    );
  return (
    <main className={`shell ${styles.professionalShell}`}>
      <SystemClientMonitor />
      <OnboardingGate currentUser={currentUser} />
      <aside className={mobileNavOpen ? "mobileOpen" : ""}>
        <button className="mobileSidebarClose" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}>×</button>
        <div className="brand">
          <img
            className="brandLogoMark"
            src="/powerbuild-logo-transparent.png"
            alt="PowerBuild logo"
          />
          <span>
            <strong>POWERBUILD</strong>
            <small>COMPANY HUB</small>
          </span>
        </div>
        {hrOnlyAccess ? (
          <>
            <div className="company">
              <i>HR</i>
              <span>
                <b>Human Resources</b>
                <small>Employee Records & assessments</small>
              </span>
            </div>
            <p>EMPLOYEE RECORDS</p>
          </>
        ) : buyerOnlyAccess ? (
          <>
            <div className="company">
              <i>BY</i>
              <span>
                <b>Buying / Procurement</b>
                <small>Buyer & Stock Orders access</small>
              </span>
            </div>
            <p>BUYER ACCESS</p>
          </>
        ) : branchStockOnlyAccess ? (
          <>
            <div className="company">
              <i>SO</i>
              <span>
                <b>{currentUser.department || "Branch Stock Orders"}</b>
                <small>Branch ordering access</small>
              </span>
            </div>
            <p>STOCK ORDER ACCESS</p>
          </>
        ) : (
          <>
            <button
              className="company"
              onClick={() => {
                setWorkspaceOpen(true);
                setMobileNavOpen(false);
              }}
            >
              <i>PG</i>
              <span>
                <b>PowerBuild Group</b>
                <small>19 stores · 3 divisions</small>
              </span>
            </button>
            <p>WORKSPACE</p>
          </>
        )}
        <nav>
          {!hrOnlyAccess && !restrictedOperationsAccess && (
            <button
              onClick={() => {
                setWorkspaceOpen(true);
                setMobileNavOpen(false);
              }}
            >
              <i className="sidebarNavIcon"><SidebarIcon name="Company Workspaces" /></i>Company Workspaces
            </button>
          )}
          {/* PAIA_MANUAL_SIDEBAR_BUTTON_V4: Built-in direct sidebar entry, no installer required. */}
          <button
            type="button"
            aria-label="Open PAIA Manual"
            title="View the PowerBuild PAIA Manual"
            onClick={() => {
              setMobileNavOpen(false);
              window.location.assign("/paia");
            }}
          >
            <i className="sidebarNavIcon">
              <svg
                width="19" height="19" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
                strokeLinejoin="round" aria-hidden="true"
              >
                <path d="M6 3h9l4 4v14H6z" />
                <path d="M15 3v5h4M9 12h7M9 16h7" />
              </svg>
            </i>
            PAIA Manual
          </button>
          {sidebarNavigation.map((n) => {
            // Keep the legacy module available to dedicated branch-ordering accounts only.
            if (n === "Stock Orders" && !branchStockOnlyAccess) return null;
            // Keep dedicated procurement accounts able to access their assigned workspace.
            if (n === "Buyer Workspace" && !buyerOnlyAccess) return null;
            if (n === "Branch Intelligence" && !canViewBranchIntelligence(currentUser.role || "", currentUser.access_scope || "")) return null;
            return (
            <button
              key={n}
              className={active === n ? "active" : ""}
              onClick={() => {
                if (n === "Sales / Tills") {
                  window.location.assign("/tills");
                  return;
                }
                setActive(n);
                setSearch("");
                setMobileNavOpen(false);
              }}
            >
              <i className="sidebarNavIcon">
                <SidebarIcon name={n} />
              </i>
              {n}
              {n === "Approvals" && (
                <em>
                  {
                    tasks.filter(
                      (t) =>
                        t.status === "Complete" &&
                        t.approval_status === "Awaiting approval",
                    ).length
                  }
                </em>
              )}
            </button>
            );
          })}
        </nav>
        {!hrOnlyAccess && !restrictedOperationsAccess && (
          <button
            className="aiSide"
            onClick={() => {
              setSidekickOpen(true);
              setMobileNavOpen(false);
            }}
          >
            ✦ AI Sidekick
          </button>
        )}
        {canManageTeam && (
          <button
            className="inviteSide"
            onClick={() => {
              setTeamOpen(true);
              setMobileNavOpen(false);
            }}
          >
            ＋ Manage user access
          </button>
        )}
        <div className="user">
          <i>{currentUser.name.slice(0, 2).toUpperCase()}</i>
          <span>
            <b>{currentUser.name}</b>
            <small>{currentUser.role || "Hub member"}</small>
          </span>
        </div>
      {(currentUser.access_scope === "Full company" || currentUser.role === "Human Resource (HR)") && <AssessmentCentreLink href="/assessments" style={{display:"block",margin:"12px 4px",padding:"12px",background:"#ffd82d",color:"#142b3d",borderRadius:6,fontSize:12,fontWeight:800,textDecoration:"none"}}>HR assessments &amp; candidate tests ↗</AssessmentCentreLink>}
      </aside>
      {mobileNavOpen && (
        <button
          className="mobileNavBackdrop"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <section className="main">
        <header>
          <button
            className="mobileMenuBtn"
            aria-label="Open navigation"
            onClick={() => setMobileNavOpen(true)}
          >
            ☰
          </button>
          <div className="headerTitle">
            <h1>{active}</h1>
            <p>
              {active === "Executive Overview"
                ? "Master view · All stores, departments and the wholesale division"
                : viewCopy[active]}
            </p>
            <a
              className={styles.companyWebsiteLink}
              href="https://maliks.co.za/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="View our website, maliks.co.za (opens in a new tab)"
            >
              View our website
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                strokeLinejoin="round" aria-hidden="true">
                <path d="M7 17 17 7M7 7h10v10" />
              </svg>
            </a>
          </div>
          <div className="actions">
            {active !== "Our Catalogue" && !isStoreControlView && !isEmployeeRecordsView && !isBuyerWorkspaceView && !isStockOrdersView && !isStoreSpecialsView && !isEcommerceControlView && !isSystemControlView && !isRolloutOnboardingView && !isBranchIntelligenceView && (
              <label>
                ⌕
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tasks, owners..."
                />
              </label>
            )}
            {!hrOnlyAccess && !restrictedOperationsAccess && (
              <>
                <button
                  className="quickActionsHeaderBtn"
                  onClick={() => setQuickActionsOpen(true)}
                >
                  ⚡ Quick
                </button>
                <button
                  className="notificationBtn"
                  onClick={() => setNotificationsOpen(true)}
                >
                  ◇ Inbox {unread > 0 && <em>{unread}</em>}
                </button>
              </>
            )}
            {canManageTeam && (
              <button className="teamBtn" onClick={() => setTeamOpen(true)}>
                ♙ Access
              </button>
            )}
            <PwaInstallButton />
            {!readOnlyAccess && !restrictedOperationsAccess && active !== "Our Catalogue" && !isStoreControlView && !isEmployeeRecordsView && !isBuyerWorkspaceView && !isStockOrdersView && !isStoreSpecialsView && !isEcommerceControlView && !isSystemControlView && !isRolloutOnboardingView && !isBranchIntelligenceView && (
              <button className="primary" onClick={openComposer}>
                ＋ Add task
              </button>
            )}
          </div>
        </header>
        {isStoreControlView ? (
          <StoreControls
            initialView={active}
            currentUser={currentUser}
            onNavigate={(view) => {
              setActive(view);
              setSearch("");
            }}
          />
        ) : isEmployeeRecordsView ? (
          <EmployeeRecords currentUser={currentUser} />
        ) : isBuyerWorkspaceView ? (
          <BuyerWorkspace currentUser={currentUser} onNavigate={(view) => { setActive(view); setSearch(""); }} />
        ) : isStockOrdersView ? (
          <StockOrdersWorkspace currentUser={currentUser} />
        ) : isStoreSpecialsView ? (
          <StoreSpecials currentUser={currentUser} />
        ) : isEcommerceControlView ? (
          <EcommerceControl />
        ) : isBranchIntelligenceView && canViewBranchIntelligence(currentUser.role || "", currentUser.access_scope || "") ? (
          <BranchIntelligence />
        ) : isSystemControlView ? (
          <SystemControlCentre currentUser={currentUser} />
        ) : isRolloutOnboardingView ? (
          <RolloutOnboardingCentre currentUser={currentUser} />
        ) : active === "Our Catalogue" ? (
          <Catalogue currentUserEmail={currentUser.email} />
        ) : active === "SOP & Manuals" ? (
          <SopLibrary
            onTasksChanged={load}
            teamMembers={teamMembers}
            currentUser={currentUser}
          />
        ) : (
          <OperationalView
            key={active}
            active={active}
            tasks={tasks as HubTask[]}
            shown={shown as HubTask[]}
            loading={loading}
            mode={mode}
            setMode={setMode}
            openTask={(task) => {
              setReturnWorkspaceAfterTask("");
              void detail(task as Task);
            }}
            setStatus={status}
            approveTask={approveTask}
            returnTaskToWork={returnTaskToWork}
            openWorkspaces={(name) => {
              setWorkspaceTarget(name || "");
              setWorkspaceCreate(false);
              setWorkspaceOpen(true);
            }}
            createStore={() => {
              setWorkspaceTarget("");
              setWorkspaceCreate(true);
              setWorkspaceOpen(true);
            }}
            addTask={openComposer}
            workspaces={workspaces}
            navigateTo={(view) => {
              setActive(view);
              setSearch("");
            }}
          />
        )}
      </section>
      {!hrOnlyAccess && !restrictedOperationsAccess && !open && !quickActionsOpen && !quickWorkflow && !photoTaskPickerOpen && (
        <button
          className="mobileQuickActionsFab"
          onClick={() => setQuickActionsOpen(true)}
          aria-label="Open quick actions"
        >
          <i>＋</i><span>Quick</span>
        </button>
      )}
      <input
        ref={quickPhotoInput}
        className="quickPhotoInput"
        hidden
        type="file"
        accept="image/*"
        onChange={uploadQuickPhoto}
      />
      {quickActionsOpen && !hrOnlyAccess && !restrictedOperationsAccess && (
        <div className="overlay quickActionsOverlay" onMouseDown={() => setQuickActionsOpen(false)}>
          <section className="quickActionsSheet" onMouseDown={(event) => event.stopPropagation()}>
            <header>
              <span>
                <small>POWERBUILD MOBILE</small>
                <h2>Quick actions</h2>
                <p>Start the most common store and management actions in one tap.</p>
              </span>
              <button className="quickActionsClose" onClick={() => setQuickActionsOpen(false)} aria-label="Close quick actions">×</button>
            </header>
            <div className="quickActionsGrid">
              {!readOnlyAccess && <button onClick={() => { setQuickActionsOpen(false); openComposer(); }}><i className="qaBlue">＋</i><span><b>New Task</b><small>Create and assign a task</small></span></button>}
              <button onClick={() => quickNavigate("Store Audits")}><i className="qaGold">✓</i><span><b>Audit Store</b><small>Open the digital store audit</small></span></button>
              <button onClick={() => quickNavigate("Daily Checklists")}><i className="qaGreen">☑</i><span><b>Daily Checklist</b><small>Complete today&apos;s manager controls</small></span></button>
              {availableNav.includes("Employee Records") && <button onClick={() => quickNavigate("Employee Records")}><i className="qaTeal">♙</i><span><b>Staff Attendance</b><small>Mark at work, absent or late</small></span></button>}
              {!readOnlyAccess && <button onClick={() => openStructuredWorkflow("incident")}><i className="qaRed">!</i><span><b>Report Incident</b><small>Capture an urgent store issue</small></span></button>}
              {!readOnlyAccess && <button onClick={beginQuickPhoto} disabled={quickPhotoUploading}><i className="qaPurple">▧</i><span><b>{quickPhotoUploading ? "Uploading…" : "Upload Photo"}</b><small>Add evidence to an open task</small></span></button>}
              {!readOnlyAccess && <button onClick={() => openStructuredWorkflow("capex")}><i className="qaGreen">R</i><span><b>CAPEX Request</b><small>Submit an expenditure request</small></span></button>}
              {!readOnlyAccess && <button onClick={() => openStructuredWorkflow("stock")}><i className="qaOrange">#</i><span><b>Stock Count</b><small>Start a controlled count task</small></span></button>}
              {availableNav.includes("Wholesale Division") && <button onClick={() => quickNavigate("Wholesale Division")}><i className="qaTeal">↗</i><span><b>Customer Visit</b><small>Open Wholesale CRM and visits</small></span></button>}
              {availableNav.includes("Approvals") && <button onClick={() => quickNavigate("Approvals")}><i className="qaNavy">◇</i><span><b>Approve Item</b><small>Review completed work awaiting approval</small></span></button>}
            </div>
          </section>
        </div>
      )}
      {quickWorkflow && (
        <div className="overlay quickWorkflowOverlay" onMouseDown={() => !quickWorkflowSaving && setQuickWorkflow(null)}>
          <section className="quickWorkflowModal" onMouseDown={(event) => event.stopPropagation()}>
            <header>
              <span>
                <small>POWERBUILD QUICK WORKFLOW</small>
                <h2>{quickWorkflow === "incident" ? "Report Incident" : quickWorkflow === "capex" ? "CAPEX Request" : quickWorkflow === "stock" ? "Stock Count" : "Store Audit"}</h2>
                <p>Complete the required control fields. The record is saved into the Hub and can be followed through to completion.</p>
              </span>
              <button className="quickActionsClose" onClick={() => setQuickWorkflow(null)} aria-label="Close workflow">×</button>
            </header>
            <div className="quickWorkflowBody">
              <div className="quickWorkflowFields twoCol">
                <label>Store / Workspace<select value={quickWorkflowForm.workspace} onChange={(e) => updateQuickWorkflowField("workspace", e.target.value)}>{workspaceNames.map((name) => <option key={name}>{name}</option>)}</select></label>
                {quickWorkflow !== "capex" && <label>Department / Area<input value={quickWorkflow === "audit" ? quickWorkflowForm.auditArea : quickWorkflowForm.department} onChange={(e) => updateQuickWorkflowField(quickWorkflow === "audit" ? "auditArea" : "department", e.target.value)} placeholder="e.g. Receiving, Yard, Paint" /></label>}
              </div>

              {quickWorkflow === "incident" && <>
                <div className="quickWorkflowFields twoCol">
                  <label>Incident Type<select value={quickWorkflowForm.incidentType} onChange={(e) => updateQuickWorkflowField("incidentType", e.target.value)}><option value="">Select type</option><option>Stock loss / shortage</option><option>Damage / breakage</option><option>Theft / security</option><option>Customer incident</option><option>Staff incident</option><option>Vehicle / delivery</option><option>Safety incident</option><option>Other</option></select></label>
                  <label>Date & Time<input type="datetime-local" value={quickWorkflowForm.eventDateTime} onChange={(e) => updateQuickWorkflowField("eventDateTime", e.target.value)} /></label>
                </div>
                <label>Description<textarea value={quickWorkflowForm.description} onChange={(e) => updateQuickWorkflowField("description", e.target.value)} placeholder="What happened? Include the facts and immediate action taken." /></label>
                <div className="quickWorkflowFields twoCol"><label>Estimated Loss (R)<input inputMode="decimal" value={quickWorkflowForm.estimatedLoss} onChange={(e) => updateQuickWorkflowField("estimatedLoss", e.target.value)} placeholder="0.00" /></label><label>Responsible / Involved Person<input value={quickWorkflowForm.responsiblePerson} onChange={(e) => updateQuickWorkflowField("responsiblePerson", e.target.value)} /></label></div>
                <label>Corrective Action<textarea value={quickWorkflowForm.correctiveAction} onChange={(e) => updateQuickWorkflowField("correctiveAction", e.target.value)} placeholder="Action required to close or prevent recurrence" /></label>
                <label>Manager Sign-off<input value={quickWorkflowForm.managerSignoff} onChange={(e) => updateQuickWorkflowField("managerSignoff", e.target.value)} /></label>
              </>}

              {quickWorkflow === "capex" && <>
                <div className="quickWorkflowFields twoCol"><label>CAPEX Category<select value={quickWorkflowForm.category} onChange={(e) => updateQuickWorkflowField("category", e.target.value)}><option value="">Select category</option><option>Shelving / Fixtures</option><option>Systems / IT</option><option>Renovation / Building</option><option>Equipment</option><option>Vehicle</option><option>Signage</option><option>Security</option><option>Other</option></select></label><label>Urgency<select value={quickWorkflowForm.urgency} onChange={(e) => updateQuickWorkflowField("urgency", e.target.value)}><option>Normal</option><option>Urgent</option></select></label></div>
                <label>Item / Work Required<input value={quickWorkflowForm.requirement} onChange={(e) => updateQuickWorkflowField("requirement", e.target.value)} placeholder="What must be purchased or completed?" /></label>
                <label>Operational Reason<textarea value={quickWorkflowForm.reason} onChange={(e) => updateQuickWorkflowField("reason", e.target.value)} placeholder="Why is this CAPEX required?" /></label>
                <div className="quickWorkflowFields twoCol"><label>Estimated Cost (R)<input inputMode="decimal" value={quickWorkflowForm.estimatedCost} onChange={(e) => updateQuickWorkflowField("estimatedCost", e.target.value)} /></label><label>Supplier / Quote Reference<input value={quickWorkflowForm.supplierQuote} onChange={(e) => updateQuickWorkflowField("supplierQuote", e.target.value)} placeholder="Supplier name or quotation no." /></label></div>
              </>}

              {quickWorkflow === "stock" && <>
                <div className="quickWorkflowFields twoCol"><label>Count Date<input type="date" value={quickWorkflowForm.countDate} onChange={(e) => updateQuickWorkflowField("countDate", e.target.value)} /></label><label>Counted By<input value={quickWorkflowForm.countedBy} onChange={(e) => updateQuickWorkflowField("countedBy", e.target.value)} /></label></div>
                <label>Variance Notes<textarea value={quickWorkflowForm.varianceNotes} onChange={(e) => updateQuickWorkflowField("varianceNotes", e.target.value)} placeholder="Record shortages, overages, recounts or exceptions" /></label>
                <label>Supervisor Sign-off<input value={quickWorkflowForm.supervisorSignoff} onChange={(e) => updateQuickWorkflowField("supervisorSignoff", e.target.value)} placeholder="Supervisor name" /></label>
              </>}

              {quickWorkflow === "audit" && <>
                <div className="quickWorkflowFields twoCol"><label>Audit Score (%)<input type="number" min="0" max="100" value={quickWorkflowForm.auditScore} onChange={(e) => updateQuickWorkflowField("auditScore", e.target.value)} placeholder="0 - 100" /></label><label>Corrective Action Due<input type="date" value={quickWorkflowForm.dueDate} onChange={(e) => updateQuickWorkflowField("dueDate", e.target.value)} /></label></div>
                <label>Findings<textarea value={quickWorkflowForm.findings} onChange={(e) => updateQuickWorkflowField("findings", e.target.value)} placeholder="Record observations, non-compliance and good practice" /></label>
                <label>Corrective Action<textarea value={quickWorkflowForm.correctiveAction} onChange={(e) => updateQuickWorkflowField("correctiveAction", e.target.value)} placeholder="What must be corrected?" /></label>
                <div className="quickWorkflowFields twoCol"><label>Responsible Person<input value={quickWorkflowForm.auditResponsible} onChange={(e) => updateQuickWorkflowField("auditResponsible", e.target.value)} /></label><label>Manager Sign-off<input value={quickWorkflowForm.auditManagerSignoff} onChange={(e) => updateQuickWorkflowField("auditManagerSignoff", e.target.value)} /></label></div>
              </>}

              <label className="quickWorkflowFile">Photo / Supporting Document<input type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" onChange={(e) => setQuickWorkflowFile(e.target.files?.[0] || null)} /><small>{quickWorkflowFile ? quickWorkflowFile.name : "Optional — attach photo evidence, quotation or count sheet."}</small></label>
            </div>
            <footer><button disabled={quickWorkflowSaving} onClick={() => setQuickWorkflow(null)}>Cancel</button><button className="primary" disabled={quickWorkflowSaving} onClick={() => void submitQuickWorkflow()}>{quickWorkflowSaving ? "Saving…" : quickWorkflow === "incident" ? "Submit Incident" : quickWorkflow === "capex" ? "Submit CAPEX" : quickWorkflow === "stock" ? "Save Stock Count" : "Save Audit"}</button></footer>
          </section>
        </div>
      )}
      {photoTaskPickerOpen && (
        <div className="overlay quickActionsOverlay" onMouseDown={() => setPhotoTaskPickerOpen(false)}>
          <section className="quickPhotoSheet" onMouseDown={(event) => event.stopPropagation()}>
            <header>
              <span><small>PHOTO EVIDENCE</small><h2>Choose the task</h2><p>The photo will be attached directly to the selected task.</p></span>
              <button className="quickActionsClose" onClick={() => setPhotoTaskPickerOpen(false)} aria-label="Close photo task picker">×</button>
            </header>
            <div className="quickPhotoTaskList">
              {quickPhotoTasks.map((task) => (
                <button key={task.id} onClick={() => chooseQuickPhotoTask(task)}>
                  <i>▧</i>
                  <span><b>{task.title}</b><small>{task.project} · {task.status}</small></span>
                  <em>{task.due || "No due date"}</em>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      {open && (
        <div className="overlay" onMouseDown={() => setOpen(false)}>
          <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <header>
              <span>
                <h2>Add and assign task</h2>
                <p>
                  Create the item inside the correct company module and
                  workspace.
                </p>
              </span>
              <button onClick={() => setOpen(false)}>×</button>
            </header>
            <label>
              Item
              <input
                autoFocus
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="What needs to be done?"
              />
            </label>
            <label>
              Description
              <textarea
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
                placeholder="Instructions, expected outcome and relevant details"
              />
            </label>
            <div className="fields">
              <label>
                Workspace
                <select
                  value={draft.project}
                  onChange={(e) =>
                    setDraft({ ...draft, project: e.target.value })
                  }
                >
                  {workspaceNames.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label>
                Group
                <select
                  value={draft.task_group}
                  onChange={(e) =>
                    setDraft({ ...draft, task_group: e.target.value })
                  }
                >
                  <option>Store Tasks</option>
                  <option>Regional Tasks</option>
                  <option>Audit Tasks</option>
                </select>
              </label>
              <label>
                Due Date
                <input
                  type="date"
                  value={draft.due}
                  onChange={(e) => setDraft({ ...draft, due: e.target.value })}
                />
              </label>
              <label>
                Status
                <select
                  value={draft.status}
                  onChange={(e) =>
                    setDraft({ ...draft, status: e.target.value as Status })
                  }
                >
                  <option>Not started</option>
                  <option>In progress</option>
                  <option>Blocked</option>
                  <option>Complete</option>
                </select>
              </label>
              <label>
                Task Type
                <select
                  value={draft.task_type}
                  onChange={(e) =>
                    setDraft({ ...draft, task_type: e.target.value })
                  }
                >
                  <option>General</option>
                  <option>Operations</option>
                  <option>Maintenance</option>
                  <option>Stock</option>
                  <option>HR / Staffing</option>
                  <option>Audit</option>
                  <option>Incident</option>
                  <option>Regional Instruction</option>
                  <option>CAPEX</option>
                  <option>Receiving</option>
                  <option>Dispatch</option>
                  <option>Sales</option>
                </select>
              </label>
              <label>
                Priority
                <select
                  value={draft.priority}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      priority: e.target.value as Task["priority"],
                    })
                  }
                >
                  <option>High</option>
                  <option>Medium</option>
                  <option>Low</option>
                </select>
              </label>
              <label>
                Assignee
                <select
                  value={selectedAssigneeValue}
                  onChange={(e) => setDraftAssignee(e.target.value)}
                >
                  {teamMembers.length > 0 && (
                    <optgroup label="Team members">
                      {teamMembers.map((member) => (
                        <option
                          key={member.email}
                          value={`member:${member.email}`}
                        >
                          {member.name} · {member.department}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Unassigned role">
                    {roleAssignees.map((person) => (
                      <option key={person} value={`role:${person}`}>
                        {person}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>
            </div>
            <footer>
              <button onClick={() => setOpen(false)}>Cancel</button>
              <button className="primary" disabled={mainTaskSaving} onClick={() => void add()}>
                {mainTaskSaving ? "Creating…" : "Create task"}
              </button>
            </footer>
          </div>
        </div>
      )}
      {deleteConfirmTask && (
        <div
          className="overlay deleteConfirmOverlay"
          onMouseDown={() => !deleteBusy && setDeleteConfirmTask(null)}
        >
          <div
            className="deleteConfirmModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-task-title"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="deleteConfirmIcon">!</div>
            <h2 id="delete-task-title">Delete task?</h2>
            <p>
              Are you sure you want to delete <strong>“{deleteConfirmTask.title}”</strong>?
            </p>
            <small>
              This will permanently remove the task, its comments, attachments and task notifications.
            </small>
            <div className="deleteConfirmActions">
              <button
                type="button"
                className="deleteConfirmCancel"
                disabled={deleteBusy}
                onClick={() => setDeleteConfirmTask(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="deleteConfirmButton"
                disabled={deleteBusy}
                onClick={() => void deleteTask(deleteConfirmTask)}
              >
                {deleteBusy ? "Deleting..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
      {selected && (
        <div
          className="overlay taskOverlay"
          onMouseDown={closeTaskDetail}
        >
          <div className="detail" onMouseDown={(e) => e.stopPropagation()}>
            <header>
              <span>
                <em className={`tag ${selected.priority}`}>
                  ● {selected.priority}
                </em>
                <h2>{selected.title}</h2>
                <p>
                  {selected.project} · {selected.task_group || "Store Tasks"}
                </p>
              </span>
              <div className="taskHeaderActions">
                {!readOnlyAccess && (
                  <button
                    className="deleteTaskBtn"
                    onClick={() => setDeleteConfirmTask(selected)}
                    title="Delete task"
                  >
                    Delete
                  </button>
                )}
                <button
                  className="taskCloseBtn"
                  onClick={closeTaskDetail}
                  aria-label="Close task"
                >
                  ×
                </button>
              </div>
            </header>
            <div className="detailBody">
              <section>
                <h3>Task details</h3>
                <p className="description">
                  {selected.description ||
                    "No additional instructions have been added yet."}
                </p>
                <div className="facts">
                  <span>
                    <small>Assignee</small>
                    <select
                      value={
                        selected.assignee_email
                          ? `member:${selected.assignee_email}`
                          : `role:${selected.assignee}`
                      }
                      onChange={(e) =>
                        void updateTaskAssignee(selected, e.target.value)
                      }
                    >
                      {teamMembers.length > 0 && (
                        <optgroup label="Team members">
                          {teamMembers.map((member) => (
                            <option
                              key={member.email}
                              value={`member:${member.email}`}
                            >
                              {member.name} · {member.department}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Unassigned role">
                        {Array.from(
                          new Set([...roleAssignees, selected.assignee]),
                        ).map((person) => (
                          <option key={person} value={`role:${person}`}>
                            {person}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </span>
                  <span>
                    <small>Task Type</small>
                    <b>{selected.task_type || "General"}</b>
                  </span>
                  <span>
                    <small>Due Date</small>
                    <b>{selected.due}</b>
                  </span>
                  <span>
                    <small>Status</small>
                    <select
                      value={selected.status}
                      onChange={(e) => {
                        const s = e.target.value as Status;
                        void status(selected.id, s);
                      }}
                    >
                      <option>Not started</option>
                      <option>In progress</option>
                      <option>Blocked</option>
                      <option value="Returned" disabled>Returned</option>
                      <option>Complete</option>
                    </select>
                  </span>
                </div>
                <div className="taskControlPanel">
                  <div className="taskControlHeading">
                    <h3>Task Checklist</h3>
                    <strong>{taskChecklist.filter((item) => !!item.done).length} / {taskChecklist.length} completed</strong>
                  </div>
                  <div className="taskProgressTrack" role="progressbar"
                    aria-valuemin={0} aria-valuemax={100}
                    aria-valuenow={taskChecklist.length ? Math.round(taskChecklist.filter((item) => !!item.done).length / taskChecklist.length * 100) : 0}>
                    <span style={{width: `${taskChecklist.length ? Math.round(taskChecklist.filter((item) => !!item.done).length / taskChecklist.length * 100) : 0}%`}} />
                  </div>
                  {taskChecklist.map((item) => (
                    <div className="taskChecklistRow" key={item.id}>
                      <label>
                        <input type="checkbox" checked={!!item.done}
                          disabled={readOnlyAccess || taskControlsBusy || selected.status === "Complete"}
                          onChange={(event) => void updateChecklist({ action: "toggle", item_id: item.id, done: event.target.checked })}/>
                        <span className={item.done ? "taskChecklistDone" : ""}>{item.body}</span>
                      </label>
                      {!readOnlyAccess && selected.status !== "Complete" && (
                        <button className="taskChecklistRemove" disabled={taskControlsBusy}
                          aria-label={`Remove ${item.body}`} onClick={() => void updateChecklist({ action: "remove", item_id: item.id })}>×</button>
                      )}
                    </div>
                  ))}
                  {!taskChecklist.length && <p className="taskControlHint">No checklist yet. Add clear actions staff must finish and verify.</p>}
                  {!readOnlyAccess && selected.status !== "Complete" && (
                    <div className="taskChecklistAdd">
                      <input type="text" maxLength={240} value={newChecklistItem}
                        placeholder="Add a step, e.g. Manager verifies daily stock count"
                        onChange={(event) => setNewChecklistItem(event.target.value)}
                        onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void updateChecklist({ action: "add", text: newChecklistItem }); } }} />
                      <button disabled={taskControlsBusy || !newChecklistItem.trim()}
                        onClick={() => void updateChecklist({ action: "add", text: newChecklistItem })}>
                        Add Step
                      </button>
                    </div>
                  )}
                  <p className="taskControlHint">For checklist-managed tasks, every step and at least one photo/document must be attached before approval.</p>
                  {taskControlsError && <p className="taskControlError" role="alert">{taskControlsError}</p>}
                </div>
                <div className="taskControlPanel taskApprovalPanel">
                  <div className="taskControlHeading"><h3>Manager Sign-off</h3><span>{selected.approval_status || "Not submitted"}</span></div>
                  {selected.approval_status === "Approved" ? (
                    <p className="taskControlHint">Approved and signed off. See the activity timeline for the approving manager and timestamp.</p>
                  ) : selected.status === "Complete" && selected.approval_status === "Awaiting approval" ? (
                    <>
                      <p className="taskControlHint">Awaiting an authorised manager&apos;s review of the completed work and evidence.</p>
                      {["Owner / Admin", "Developer / Technical Admin", "Store Manager", "Regional Manager", "Operations Manager"].includes(currentUser.role || "") || (currentUser.role === "Executive / EXCO" && currentUser.access_scope === "Full company") ? (
                        <div className="taskApprovalButtons">
                          <button className="taskApprove" onClick={() => void approveTask(selected.id)}>✓ Approve & Sign Off</button>
                          <button className="taskReturn" onClick={() => void returnTaskToWork(selected.id)}>↩ Return for Correction</button>
                          <button className="taskReject" onClick={() => void rejectTask(selected.id)}>✕ Reject</button>
                        </div>
                      ) : null}
                    </>
                  ) : !readOnlyAccess ? (
                    <button className="taskSubmitApproval"
                      onClick={() => void status(selected.id, "Complete")}>Submit for Approval</button>
                  ) : null}
                </div>
                <div className="taskControlPanel">
                  <div className="taskControlHeading"><h3>Activity Timeline</h3><span>{taskActivity.length} recent events</span></div>
                  <ol className="taskActivityList">
                    {taskActivity.map((entry) => (
                      <li key={entry.id}>
                        <strong>{entry.action.replaceAll("_", " ").toLowerCase()}</strong>
                        <span>{entry.details || "—"}</span>
                        <small>{entry.actor_name} · {new Date(entry.created_at).toLocaleString()}</small>
                      </li>
                    ))}
                    {!taskActivity.length && <li className="taskActivityEmpty">No activity recorded yet. New actions will appear here.</li>}
                  </ol>
                </div>
                <h3>Updates & comments</h3>
                <div className="commentBox">
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add an update, question or instruction…"
                  />
                  <button onClick={addComment}>Post update</button>
                </div>
                <div className="comments">
                  {comments.map((c) => (
                    <article key={c.id}>
                      <i>{c.author.slice(0, 2).toUpperCase()}</i>
                      <span>
                        <b>{c.author}</b>
                        <small>{new Date(c.created_at).toLocaleString()}</small>
                        <p>{c.body}</p>
                      </span>
                    </article>
                  ))}
                  {!comments.length && <p className="empty">No updates yet.</p>}
                </div>
              </section>
              <aside className="files">
                <h3>Documents & pictures</h3>
                <p className="taskEvidenceHint"><b>Completion Evidence</b> — Upload photos, signed count sheets, PDFs or supporting documents. {files.length} file(s) attached.</p>
                <button
                  className="uploadBtn"
                  onClick={() => upload.current?.click()}
                >
                  ＋ Upload attachment
                </button>
                <input
                  ref={upload}
                  hidden
                  type="file"
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                  onChange={uploadFile}
                />
                <small>Pictures, PDFs, Word and Excel · Max 15MB</small>
                {files.map((f) => (
                  <a
                    key={f.id}
                    href={`/api/attachments/${f.id}`}
                    target="_blank"
                  >
                    <i>{f.type.startsWith("image/") ? "▧" : "▤"}</i>
                    <span>
                      <b>{f.name}</b>
                      <small>
                        {(f.size / 1024).toFixed(0)} KB · {f.uploaded_by}
                      </small>
                    </span>
                  </a>
                ))}
                {!files.length && <p className="empty">No files attached.</p>}
              </aside>
            </div>
          </div>
        </div>
      )}
      {teamOpen && (
        <div className="overlay" onMouseDown={() => setTeamOpen(false)}>
          <div className="teamModal" onMouseDown={(e) => e.stopPropagation()}>
            <header>
              <span>
                <h2>Team access</h2>
                <p>Invite employees to work in the Maliks Group Hub.</p>
              </span>
              <button onClick={() => setTeamOpen(false)}>×</button>
            </header>
            <div className="inviteCard">
              <i>{emailDeliveryReady ? "✉" : "🔗"}</i>
              <span>
                <b>
                  {emailDeliveryReady
                    ? "Automatic invitation email is connected"
                    : "Secure invitations are ready"}
                </b>
                <p>
                  {emailDeliveryReady
                    ? "Adding an employee sends their secure sign-in and installation email automatically."
                    : "Add each employee below, then email or copy their secure invitation. Automatic sending activates when the company email sender is connected."}
                </p>
              </span>
              <button onClick={copyLink}>Copy link</button>
            </div>
            <div className="teamInviteForm" ref={memberForm}>
              <h3>{editingMemberEmail ? "Edit member access" : "Add team member"}</h3>
              {editingMemberEmail && (
                <div className="accessEditNotice">
                  Editing access for <b>{editingMemberEmail}</b>
                  <button
                    onClick={() => {
                      setEditingMemberEmail("");
                      setMemberError("");
                      setMemberDraft({
                        name: "",
                        email: "",
                        role: "Member / Contributor",
                        department: "Operations",
                        access_scope: "Assigned workspace",
                        workspace_access: [],
                      });
                    }}
                  >
                    Cancel edit
                  </button>
                </div>
              )}
              {memberError && <div className="formError">{memberError}</div>}
              <div>
                <label>
                  Full name
                  <input
                    value={memberDraft.name}
                    onChange={(e) =>
                      setMemberDraft({ ...memberDraft, name: e.target.value })
                    }
                    placeholder="Employee name"
                  />
                </label>
                <label>
                  Email address
                  <input
                    type="email"
                    value={memberDraft.email}
                    readOnly={Boolean(editingMemberEmail)}
                    onChange={(e) =>
                      setMemberDraft({ ...memberDraft, email: e.target.value })
                    }
                    placeholder="name@company.co.za"
                  />
                </label>
                <label>
                  Role
                  <select
                    value={memberDraft.role}
                    onChange={(e) => {
                      const role = e.target.value,
                        elevated = [
                          "Owner / Admin",
                          "Developer / Technical Admin",
                          "Executive / EXCO",
                        ].includes(role);
                      const isHr = role === HUMAN_RESOURCE_ROLE;
                      const isBuyer = role === BUYER_ROLE;
                      const isBranchStock = role === BRANCH_STOCK_ROLE;
                      const isTills = role === SALES_TILLS_ROLE;
                      setMemberDraft({
                        ...memberDraft,
                        role,
                        department: isHr ? "Human Resources" : isBuyer ? "Buying" : isBranchStock || isTills ? (memberDraft.workspace_access[0] || memberDraft.department) : memberDraft.department,
                        access_scope:
                          isHr || isBuyer || isBranchStock || isTills
                            ? "Assigned workspace"
                            : !elevated && memberDraft.access_scope === "Full company"
                              ? "Assigned workspace"
                              : memberDraft.access_scope,
                        workspace_access: isBuyer
                          ? ["Buyer Workspace"]
                          : isHr || isBranchStock || isTills
                            ? memberDraft.workspace_access.slice(0, 1)
                            : memberDraft.workspace_access,
                      });
                    }}
                  >
                    {(editingMemberEmail === "msallikutti@gmail.com" ||
                      memberDraft.email.toLowerCase() === "msallikutti@gmail.com") && (
                      <option>Owner / Admin</option>
                    )}
                    <option>Developer / Technical Admin</option>
                    <option>Executive / EXCO</option>
                    <option>Regional Manager</option>
                    <option>Store Manager</option>
                    <option>Department Manager</option>
                    <option>{BUYER_ROLE}</option>
                    <option>{BRANCH_STOCK_ROLE}</option>
                    <option>{SALES_TILLS_ROLE}</option>
                    <option>{HUMAN_RESOURCE_ROLE}</option>
                    <option>Member / Contributor</option>
                    <option>Read only</option>
                  </select>
                </label>
                <label>
                  Department / Store
                  <input
                    value={memberDraft.role === HUMAN_RESOURCE_ROLE ? "Human Resources" : memberDraft.role === BUYER_ROLE ? "Buying" : (memberDraft.role === BRANCH_STOCK_ROLE || memberDraft.role === SALES_TILLS_ROLE) ? (memberDraft.workspace_access[0] || memberDraft.department) : memberDraft.department}
                    readOnly={memberDraft.role === HUMAN_RESOURCE_ROLE || memberDraft.role === BUYER_ROLE || memberDraft.role === BRANCH_STOCK_ROLE || memberDraft.role === SALES_TILLS_ROLE}
                    onChange={(e) =>
                      setMemberDraft({
                        ...memberDraft,
                        department: e.target.value,
                      })
                    }
                    placeholder="Operations or store name"
                  />
                </label>
                <label>
                  Access level
                  <select
                    value={memberDraft.access_scope}
                    disabled={memberDraft.role === HUMAN_RESOURCE_ROLE || memberDraft.role === BUYER_ROLE || memberDraft.role === BRANCH_STOCK_ROLE || memberDraft.role === SALES_TILLS_ROLE}
                    onChange={(e) =>
                      setMemberDraft({
                        ...memberDraft,
                        access_scope: e.target.value,
                        workspace_access:
                          e.target.value === "Full company"
                            ? []
                            : memberDraft.workspace_access,
                      })
                    }
                  >
                    {[
                      "Owner / Admin",
                      "Developer / Technical Admin",
                      "Executive / EXCO",
                    ].includes(memberDraft.role) && <option>Full company</option>}
                    <option>Selected workspaces</option>
                    <option>Assigned workspace</option>
                    <option>Read only</option>
                  </select>
                </label>
              </div>
              {memberDraft.role === HUMAN_RESOURCE_ROLE && (
                <div className="accessEditNotice">
                  <span>
                    <b>Human Resource (HR) — Employee Records & assessments</b><br />
                    This user is restricted to one assigned store. They cannot view tasks, dashboards, financials,
                    wholesale, SOPs, catalogue, company workspaces, AI Sidekick or Hub task notifications.
                  </span>
                </div>
              )}
              {memberDraft.role === BUYER_ROLE && (
                <div className="accessEditNotice">
                  <span>
                    <b>Buyer — restricted procurement access</b><br />
                    This user can only access Buyer Workspace, Stock Orders, Store Specials and Our Catalogue. Company workspaces,
                    dashboards, financials, employee records, wholesale CRM, SOPs, AI Sidekick, Quick Actions and Inbox are hidden.
                  </span>
                </div>
              )}
              {memberDraft.role === BRANCH_STOCK_ROLE && (
                <div className="accessEditNotice">
                  <span>
                    <b>Branch Stock Orders — branch ordering only</b><br />
                    This user can only access Stock Orders for one assigned branch. Buyer Workspace, Store Specials, Our Catalogue, company dashboards, financials, SOPs, Quick Actions and Inbox are hidden. Product browsing remains available inside the Stock Order form.
                  </span>
                </div>
              )}
              {memberDraft.role === SALES_TILLS_ROLE && (
                <div className="accessEditNotice"><span><b>Sales / Tills — one-branch checkout access</b><br />
                  When this person signs into the Hub, they will open the Sales / Tills window only.
                  Other Hub pages and protected APIs are blocked. The checkout is currently a read-only pilot with no live sales posting.
                </span></div>
              )}
              {memberDraft.access_scope === "Assigned workspace" && memberDraft.role !== BUYER_ROLE && (
                <div className="workspaceAccessPicker singleWorkspacePicker">
                  <b>
                    {memberDraft.role === HUMAN_RESOURCE_ROLE
                      ? "Store assigned to this HR user (Employee Records & assessments)"
                      : memberDraft.role === BRANCH_STOCK_ROLE
                        ? "Branch assigned to this Stock Orders user"
                        : memberDraft.role === SALES_TILLS_ROLE
                          ? "Retail store assigned to this cashier"
                        : "Store or division assigned to this person"}
                  </b>
                  <select
                    value={memberDraft.workspace_access[0] || ""}
                    onChange={(e) =>
                      setMemberDraft({
                        ...memberDraft,
                        department: memberDraft.role === HUMAN_RESOURCE_ROLE ? "Human Resources" : e.target.value,
                        workspace_access: e.target.value ? [e.target.value] : [],
                      })
                    }
                  >
                    <option value="">Select a store or division</option>
                    {workspaces.filter(workspace=>memberDraft.role!==SALES_TILLS_ROLE || workspace.type==="Store").map((workspace) => (
                      <option key={workspace.id} value={workspace.name}>
                        {workspace.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {memberDraft.role !== BUYER_ROLE && memberDraft.role !== BRANCH_STOCK_ROLE && memberDraft.role !== SALES_TILLS_ROLE && ["Selected workspaces", "Read only"].includes(memberDraft.access_scope) && (
                <div className="workspaceAccessPicker">
                  <b>
                    {memberDraft.access_scope === "Read only"
                      ? "Select the stores this person may view (no editing)"
                      : "Select stores and divisions this person may access"}
                  </b>
                  <div>
                    {workspaces.map((workspace) => (
                      <label key={workspace.id}>
                        <input
                          type="checkbox"
                          checked={memberDraft.workspace_access.includes(workspace.name)}
                          onChange={(e) =>
                            setMemberDraft({
                              ...memberDraft,
                              workspace_access: e.target.checked
                                ? [...memberDraft.workspace_access, workspace.name]
                                : memberDraft.workspace_access.filter((name) => name !== workspace.name),
                            })
                          }
                        />
                        {workspace.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <button
                className="primary"
                disabled={memberSaving}
                onClick={() => void addMember()}
              >
                {editingMemberEmail
                  ? memberSaving
                    ? "Saving access…"
                    : "Save access settings"
                  : emailDeliveryReady
                    ? "Add member & send email"
                    : "Create member invitation"}
              </button>
            </div>
            {inviteResult && (
              <div className={`inviteResult ${inviteResult.delivery}`}>
                <i>{inviteResult.delivery === "sent" ? "✓" : "✉"}</i>
                <span>
                  <b>
                    {inviteResult.delivery === "sent"
                      ? "Invitation email sent"
                      : "Invitation ready to send"}
                  </b>
                  <p>
                    {inviteResult.delivery === "sent"
                      ? `${inviteResult.name} can open the email, sign in and install the Hub.`
                      : "The secure invitation and installation instructions are ready. Email sending will become automatic once the company sender is connected."}
                  </p>
                </span>
                <div>
                  <button onClick={() => void copyInvitation(inviteResult)}>
                    Copy invite
                  </button>
                  {inviteResult.delivery !== "sent" && (
                    <button
                      className="primary"
                      onClick={() => emailInvitation(inviteResult)}
                    >
                      Email invitation
                    </button>
                  )}
                </div>
              </div>
            )}
            <div ref={memberList}>
              <h3>Current members</h3>
              {memberSuccess && (
                <div className="accessSavedBanner">
                  <i>✓</i>
                  <span>
                    <b>Access saved successfully</b>
                    <small>{memberSuccess}</small>
                  </span>
                </div>
              )}
            </div>
            <div className="memberList">
              {teamMembers.map((member) => (
                <article
                  className="member memberManageable"
                  key={member.email}
                  role="button"
                  tabIndex={0}
                  onClick={() => editMemberAccess(member)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      editMemberAccess(member);
                    }
                  }}
                >
                  <i>{member.name.slice(0, 2).toUpperCase()}</i>
                  <span>
                    <b>{member.name}</b>
                    <small>
                      {member.email} · {member.department} · {member.access_scope || "Assigned workspace"}
                    </small>
                  </span>
                  <div className="memberInviteState">
                    <em>{member.role}</em>
                    <button
                      className="editAccessBtn"
                      onClick={(event) => {
                        event.stopPropagation();
                        editMemberAccess(member);
                      }}
                    >
                      Edit access
                    </button>
                    {member.role !== "Owner / Admin" && (
                      <>
                        <small>{member.invite_status || "Active"}</small>
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            void createInvitation(member);
                          }}
                        >
                          Send invite
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
            <div className="roles">
              <h3>Role structure</h3>
              <p>
                <b>Owner / Admin</b> — full company access and team management
              </p>
              <p>
                <b>Developer / Technical Admin</b> — back-office maintenance,
                security support and system administration
              </p>
              <p>
                <b>Executive / EXCO</b> — company dashboards, reports and approvals
              </p>
              <p>
                <b>Managers</b> — manage only their selected stores or departments
              </p>
              <p>
                <b>Human Resource (HR)</b> — Employee Records & assessments for one assigned store; may maintain staff files,
                attendance, lateness, warnings and HR history, but has no access to tasks, company dashboards or Hub task notifications
              </p>
              <p>
                <b>Buyer</b> — Buyer Workspace, Our Catalogue and Store Specials only; creates purchase orders,
                compares supplier quotes, maintains suppliers, tracks deliveries and exports buying sheets to Excel
              </p>
              <p>
                <b>Member / Contributor</b> — creates and updates assigned work
              </p>
              <p>
                <b>Read only</b> — dashboards and documents without editing rights
              </p>
            </div>
            <p className="accessNote">
              Invited employees must sign in with the exact approved email.
              Other accounts cannot enter. Their assignments appear in My Work
              and their Hub Inbox.
            </p>
          </div>
        </div>
      )}
      {notificationsOpen && !hrOnlyAccess && !restrictedOperationsAccess && (
        <div
          className="overlay"
          onMouseDown={() => setNotificationsOpen(false)}
        >
          <div
            className="notificationModal"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header>
              <span>
                <h2>My Hub Inbox</h2>
                <p>
                  Tasks, approvals, employee attendance, store specials and workflow alerts for {currentUser.name || "you"}
                </p>
              </span>
              <div>
                {unread > 0 && (
                  <button onClick={() => void markAllRead()}>
                    Mark all read
                  </button>
                )}
                <button onClick={() => setNotificationsOpen(false)}>×</button>
              </div>
            </header>
            <div className="notificationList">
              {notifications.map((item) => (
                <div
                  key={item.id}
                  className={item.read_at ? "notificationEntry" : "notificationEntry unread"}
                >
                  <i>{item.read_at ? "✓" : "●"}</i>
                  <span>
                    <b>{item.title}</b>
                    <p>{item.message}</p>
                    <small>
                      {item.notification_type === "EmployeeAttendance"
                        ? `Employee Records · ${new Date(item.created_at).toLocaleString()}`
                        : item.notification_type === "StoreSpecialUpcoming" || item.notification_type === "StoreSpecialStarted"
                          ? `Store Specials · ${new Date(item.created_at).toLocaleString()}`
                          : item.notification_type === "PromotionPlanningOpened" || item.notification_type === "PromotionPlanningReminder"
                            ? `Next Promotion Planning · ${new Date(item.created_at).toLocaleString()}`
                            : `${item.project || "Task"} · Due ${item.due || "not set"} · ${new Date(item.created_at).toLocaleString()}`}
                    </small>
                  </span>
                  <button
                    type="button"
                    className="notificationOpenBtn"
                    onClick={() => openNotification(item)}
                  >
                    {item.notification_type === "EmployeeAttendance"
                      ? "View records"
                      : item.notification_type === "StoreSpecialUpcoming" || item.notification_type === "StoreSpecialStarted"
                        ? "View special"
                        : item.notification_type === "PromotionPlanningOpened" || item.notification_type === "PromotionPlanningReminder"
                          ? "Open promotion"
                          : item.notification_type === "OnboardingReminder"
                            ? "Open setup"
                            : "Open Task"}
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              ))}
              {!notifications.length && (
                <div className="moduleEmpty">
                  <i>◇</i>
                  <b>Your inbox is clear</b>
                  <p>New tasks, approvals, attendance and store-special alerts will appear here.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {workspaceOpen && (
        <WorkspacesModal
          initialTasks={tasks as WorkspaceTask[]}
          initialWorkspaces={workspaces}
          teamMembers={teamMembers}
          initialName={workspaceTarget}
          initialCreate={workspaceCreate}
          close={() => {
            setWorkspaceOpen(false);
            setWorkspaceTarget("");
            setWorkspaceCreate(false);
          }}
          onChanged={() => {
            void load();
            void loadWorkspaces();
          }}
          onTaskCreated={(task: WorkspaceTask) => {
            suppressedTaskPopupTitles.current.set(task.title.trim().toLowerCase(), Date.now() + 15000);
            setTasks((current) => [task as Task, ...current.filter((item) => item.id !== task.id)]);
          }}
          onOpenTask={(task: WorkspaceTask) => {
            setReturnWorkspaceAfterTask(task.project);
            setWorkspaceOpen(false);
            setWorkspaceTarget(task.project);
            setWorkspaceCreate(false);
            void detail(task as Task);
          }}
        />
      )}
      {!hrOnlyAccess &&
        !buyerOnlyAccess &&
        !open &&
        !selected &&
        !quickActionsOpen &&
        !quickWorkflow &&
        !photoTaskPickerOpen &&
        !workspaceOpen &&
        !teamOpen &&
        !notificationsOpen &&
        !mobileNavOpen && (
          <button
            className="mobileAiFab"
            onClick={() => setSidekickOpen(true)}
            aria-label="Open AI Sidekick"
          >
            ✦ <span>AI</span>
          </button>
        )}
      {sidekickOpen && !hrOnlyAccess && !restrictedOperationsAccess && (
        <SidekickModal
          close={() => setSidekickOpen(false)}
          openSops={() => {
            setSidekickOpen(false);
            setActive("SOP & Manuals");
          }}
        />
      )}
      {popupNotification && !hrOnlyAccess && !restrictedOperationsAccess && (
        <button
          className="taskNotificationPopup"
          onClick={() => {
            setPopupNotification(null);
            setNotificationsOpen(true);
          }}
        >
          <img src="/powerbuild-app-icon-192.png" alt="" />
          <span>
            <small>POWERBUILD HUB ALERT</small>
            <b>{popupNotification.title}</b>
            <p>{popupNotification.message}</p>
          </span>
          <em>View →</em>
        </button>
      )}
      {toast && <div className="toast">✓ {toast}</div>}
    </main>
  );
}
