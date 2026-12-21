import { AccountSettings } from "./account-settings";

export const instant = false;

// On phones /settings is the list of sections (layout.tsx); from sm up it shows Account, the first of them
export default function SettingsPage() {
  return (
    <div className="hidden sm:block">
      <AccountSettings />
    </div>
  );
}
