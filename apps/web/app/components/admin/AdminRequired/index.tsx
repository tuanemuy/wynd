import { Link } from "@tanstack/react-router";
import { buttonClass } from "@/components/ui/Button";
import { ResultCard } from "@/components/ui/ResultCard";
import { WorkScreen } from "@/components/ui/WorkScreen";

/** For everyone who opens a screen of the admins without being one. */
export function AdminRequired({ title }: { title: string }) {
  return (
    <WorkScreen title={title} back={{ to: "/", label: "周辺へ" }}>
      <div className="pt-[117px]">
        <ResultCard
          role="alert"
          title="Admin access required"
          action={
            <Link to="/account" className={buttonClass("primary")}>
              アカウントを開く
            </Link>
          }
        >
          管理者のアカウントでログインしてください。
        </ResultCard>
      </div>
    </WorkScreen>
  );
}
