import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-20 text-center">
      <Card>
        <p className="text-[28px] font-bold text-teal-700 dark:text-teal-400">404</p>
        <h1 className="mt-2 text-[20px] font-bold text-slate-900 dark:text-white">
          Page not found
        </h1>
        <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">
          The page you are looking for does not exist or has been moved.
        </p>
        <div className="mt-6">
          <Link to="/">
            <Button variant="secondary">
              <ArrowLeft className="h-4 w-4" />
              Back to home
            </Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}
