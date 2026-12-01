import { Menu, Popover, type MenuProps, type PopoverProps } from "@mui/material";
import type { KeyboardEvent } from "react";

const paper = { bgcolor: "#fff", color: "#303640", border: "1px solid #e2e5e9", borderRadius: "9px", boxShadow: "0 8px 28px #172b4d24", maxWidth: "calc(100vw - 16px)" };
type Shared = { owner: string; label: string };

export function EditorMenu({ owner, label, ...props }: MenuProps & Shared) {
  return <Menu {...props} disableRestoreFocus marginThreshold={8} transitionDuration={100}
    slotProps={{ paper: { ...{ "data-rich-text-owner": owner, "data-rich-text-modal": "true" }, className: "rich-text-popup", sx: paper },
      transition: { onEntered: element => { element.querySelector<HTMLElement>(".rt-menu-fields select")?.focus(); } },
      list: { "aria-label": label, dense: true, onKeyDownCapture: (event: KeyboardEvent<HTMLUListElement>) => {
        // Mixed formatting menus contain native fields as well as menu items.
        // Tab must reach those fields instead of using Menu's default Tab-to-close.
        if (event.key !== "Tab" || !event.currentTarget.querySelector("select,input")) return;
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"]),[role="menuitemcheckbox"]:not([aria-disabled="true"]),select:not(:disabled),input:not(:disabled),button:not(:disabled)')).filter(element => element.getClientRects().length);
        if (!controls.length) return;
        event.preventDefault(); event.stopPropagation();
        const current = controls.indexOf(document.activeElement as HTMLElement);
        controls[(current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
      } } }} />;
}

export function EditorPopover({ owner, label, ...props }: PopoverProps & Shared) {
  return <Popover {...props} disableRestoreFocus marginThreshold={8} transitionDuration={100}
    slotProps={{ paper: { ...{ "data-rich-text-owner": owner, "data-rich-text-modal": "true", "aria-label": label, role: "dialog" }, className: "rich-text-popup", sx: paper } }} />;
}
