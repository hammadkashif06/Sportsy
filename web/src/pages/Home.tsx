import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";

// Placeholder until the landing screen is designed.
export function Home() {
  return (
    <div className="themed mx-auto flex min-h-screen max-w-md flex-col gap-6 bg-bg p-6">
      <div className="flex items-center justify-between">
        <span className="text-xl font-bold text-brand">Sportsy</span>
        <ThemeToggle />
      </div>
      <h1 className="text-2xl font-semibold">Book cricket venues in Karachi</h1>
      <div className="flex gap-3">
        <Button asChild><a href="/signin">Sign in</a></Button>
        <Button asChild variant="outline"><a href="/owner">For venue owners</a></Button>
      </div>
    </div>
  );
}
