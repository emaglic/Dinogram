import Dinogram from "@/assets/logo.svg?react";
import Home from "@/assets/svg/home.svg?react";
import Circle from "@/assets/svg/circle.svg?react";
import Square from "@/assets/svg/square.svg?react";
import Triangle from "@/assets/svg/triangle.svg?react";
import FormatSizeIcon from "@mui/icons-material/FormatSize";
import AirlineStopsIcon from "@mui/icons-material/AirlineStops";
import LightModeIcon from "@mui/icons-material/LightMode";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import ImageIcon from "@mui/icons-material/Image";
import MovieIcon from "@mui/icons-material/Movie";
import DrawIcon from "@mui/icons-material/Draw";
import WarningIcon from "@mui/icons-material/Warning";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import RefreshIcon from "@mui/icons-material/Refresh";

import {
  Article as ArticleIcon,
  Language as LanguageIcon,
  Storage as StorageIcon,
  ArrowForward as ArrowForwardIcon, Code as CodeIcon,
  Cloud as CloudIcon,
  Storage as DatabaseIcon, DeveloperMode as DeveloperModeIcon,
  Dns as DnsIcon, Security as SecurityIcon,
  Terminal as TerminalIcon, Insights as InsightsIcon,
  BarChart as BarChartIcon,
  Timeline as TimelineIcon,
  Task as TaskIcon,
  FactCheck as FactCheckIcon,
  Checklist as ChecklistIcon, CalendarToday as CalendarTodayIcon,
  Event as EventIcon,
  Notifications as NotificationsIcon, Router as RouterIcon, Wifi as WifiIcon,
  Bluetooth as BluetoothIcon,
  Usb as UsbIcon,
  Keyboard as KeyboardIcon,
  Mouse as MouseIcon, DesktopWindows as DesktopWindowsIcon,
  Laptop as LaptopIcon,
  PhoneIphone as PhoneIphoneIcon,
  TabletAndroid as TabletAndroidIcon,
  Watch as WatchIcon, BugReport as BugReportIcon,
  VpnKey as VpnKeyIcon, Settings as SettingsIcon, Analytics as AnalyticsIcon, PieChart as PieChartIcon, Update as UpdateIcon,
  History as HistoryIcon,
  Layers as LayersIcon, TableChart as TableChartIcon
} from "@mui/icons-material";

const icons = {
  // Edges
  airlineStopsIcon: {
    key: "airlineStopsIcon",
    label: "Airline Stops Icon",
    icon: AirlineStopsIcon,
  },

  // Mode
  lightMode: { key: "lightMode", label: "Light Mode", icon: LightModeIcon },
  darkMode: { key: "darkMode", label: "Dark Mode", icon: DarkModeIcon },

  // Basic Shapes
  home: { key: "home", label: "Home", icon: Home },
  square: { key: "square", label: "Square", icon: Square },
  circle: { key: "circle", label: "Circle", icon: Circle },
  triangle: { key: "triangle", label: "Triangle", icon: Triangle },

  // General UI Elements
  web: { key: "web", label: "Web", icon: LanguageIcon },
  richText: { key: "richText", label: "Rich Text", icon: ArticleIcon },
  text: { key: "text", label: "Text", icon: FormatSizeIcon },
  storage: { key: "storage", label: "Storage", icon: StorageIcon },
  arrow: { key: "arrow", label: "Arrow", icon: ArrowForwardIcon },

  // Project Planning & Management
  task: { key: "task", label: "Task", icon: TaskIcon },
  checklist: { key: "checklist", label: "Checklist", icon: ChecklistIcon },
  factCheck: { key: "factCheck", label: "Fact Check", icon: FactCheckIcon },
  calendar: { key: "calendar", label: "Calendar", icon: CalendarTodayIcon },
  event: { key: "event", label: "Event", icon: EventIcon },
  notifications: {
    key: "notifications",
    label: "Notifications",
    icon: NotificationsIcon,
  },

  // Development & Tech
  code: { key: "code", label: "Code", icon: CodeIcon },
  terminal: { key: "terminal", label: "Terminal", icon: TerminalIcon },
  developerMode: {
    key: "developerMode",
    label: "Developer Mode",
    icon: DeveloperModeIcon,
  },
  bugReport: { key: "bugReport", label: "Bug Report", icon: BugReportIcon },

  // Cloud & Infrastructure
  cloud: { key: "cloud", label: "Cloud", icon: CloudIcon },
  server: { key: "server", label: "Server", icon: DnsIcon },
  dns: { key: "dns", label: "DNS", icon: DnsIcon },
  security: { key: "security", label: "Security", icon: SecurityIcon },
  database: { key: "database", label: "Database", icon: DatabaseIcon },

  // Connectivity & Devices
  wifi: { key: "wifi", label: "WiFi", icon: WifiIcon },
  bluetooth: { key: "bluetooth", label: "Bluetooth", icon: BluetoothIcon },
  usb: { key: "usb", label: "USB", icon: UsbIcon },
  router: { key: "router", label: "Router", icon: RouterIcon },

  // Hardware & System
  keyboard: { key: "keyboard", label: "Keyboard", icon: KeyboardIcon },
  mouse: { key: "mouse", label: "Mouse", icon: MouseIcon },
  desktop: { key: "desktop", label: "Desktop", icon: DesktopWindowsIcon },
  laptop: { key: "laptop", label: "Laptop", icon: LaptopIcon },
  mobile: { key: "mobile", label: "Mobile", icon: PhoneIphoneIcon },
  tablet: { key: "tablet", label: "Tablet", icon: TabletAndroidIcon },
  watch: { key: "watch", label: "Smart Watch", icon: WatchIcon },

  // System & Security
  settings: { key: "settings", label: "Settings", icon: SettingsIcon },
  update: { key: "update", label: "Update", icon: UpdateIcon },
  history: { key: "history", label: "History", icon: HistoryIcon },
  vpnKey: { key: "vpnKey", label: "VPN Key", icon: VpnKeyIcon },

  // Data & Analytics
  analytics: { key: "analytics", label: "Analytics", icon: AnalyticsIcon },
  insights: { key: "insights", label: "Insights", icon: InsightsIcon },
  timeline: { key: "timeline", label: "Timeline", icon: TimelineIcon },
  pieChart: { key: "pieChart", label: "Pie Chart", icon: PieChartIcon },
  barChart: { key: "barChart", label: "Bar Chart", icon: BarChartIcon },
  tableChart: { key: "tableChart", label: "Table Chart", icon: TableChartIcon },

  // General
  warning: { key: "warning", label: "Warning", icon: WarningIcon },
  warningOutlined: {
    key: "warningOutlined",
    label: "Warning Outlined",
    icon: WarningAmberIcon,
  },
  rotate: { key: "rotate", label: "Rotate", icon: RefreshIcon },
  refresh: { key: "refresh", label: "Refresh", icon: RefreshIcon },
  layers: { key: "layers", label: "Layers", icon: LayersIcon },

  // Media & Files
  image: { key: "image", label: "Image", icon: ImageIcon },
  movie: { key: "movie", label: "Movie", icon: MovieIcon },
  draw: { key: "draw", label: "Draw", icon: DrawIcon },

  // Dinogram
  dinogram: { key: "dinogram", label: "Dinogram", icon: Dinogram },
};

const sortedIcons = Object.fromEntries(
  Object.entries(icons).sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
);

export default sortedIcons;
