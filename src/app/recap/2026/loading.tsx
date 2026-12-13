import s from "@/components/wrapped/wrapped.module.css";

export default function WrappedLoading() {
  return (
    <div className={s.poster} role="status" aria-label="กำลังเตรียม 2026 Meeting Wrapped" data-testid="wrapped-loading">
      2026
    </div>
  );
}
