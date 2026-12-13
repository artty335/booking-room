import Button from "@mui/material/Button";
import LogoutIcon from "@mui/icons-material/Logout";
import { signOut } from "@/auth";
import { withBase } from "@/lib/base-path";

// A server-action form instead of next-auth/react's signOut(): the client
// helper assumes Auth.js lives at /api/auth and would miss the base path.
export function SignOutButton() {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: withBase("/login") });
      }}
    >
      <Button
        type="submit"
        size="small"
        color="inherit"
        variant="outlined"
        startIcon={<LogoutIcon />}
        sx={{ color: "text.secondary", borderColor: "divider" }}
      >
        ออกจากระบบ
      </Button>
    </form>
  );
}
