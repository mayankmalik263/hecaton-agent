// The keys of the screen. The line at the bottom, the list of shortcuts and the finder all read this list.
export const KEYS: { key: string; text: string; href: string }[] = [
  { key: "t", text: "New chat", href: "/" },
  { key: "c", text: "Chats", href: "/chats" },
  { key: "r", text: "Team runs", href: "/runs" },
  { key: "w", text: "Who is doing what", href: "/now" },
  { key: "s", text: "Usage", href: "/usage" },
  { key: "a", text: "Accounts", href: "/accounts" },
  { key: "f", text: "Projects", href: "/projects" },
  { key: "d", text: "Schedules", href: "/schedules" },
  { key: ",", text: "Settings", href: "/settings" },
];
export const MORE_KEYS: { key: string; text: string }[] = [
  { key: "ctrl k", text: "Find anything" },
  { key: "/", text: "Commands, in the message box" },
  { key: "tab", text: "The next preset, or finish a command" },
  { key: "ctrl s", text: "The next account" },
  { key: "ctrl x", text: "Stop the answer, in a chat" },
  { key: "ctrl o", text: "Choose the account and the model" },
  { key: "↑ ↓", text: "Choose a line. In an empty message box: your earlier messages" },
  { key: "enter", text: "Open the line, or send the message" },
  { key: "shift enter", text: "A new line in the message" },
  { key: "←", text: "To the menu" },
  { key: "→", text: "Into the page" },
  { key: "esc", text: "Out of the box, or back" },
  { key: "?", text: "This list" },
];
