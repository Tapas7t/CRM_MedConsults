import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-[#F4FBF9]">
      <div className="w-16 h-16 rounded-3xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-[#3FA396] mb-4 shadow-sm">
        <span className="material-symbols-outlined text-4xl">travel_explore</span>
      </div>

      <span className="text-xs font-bold text-[#3FA396] uppercase tracking-widest mb-1">
        404 Not Found
      </span>
      <h1 className="font-headline text-3xl sm:text-4xl font-bold text-[#0F292B] tracking-tight mb-2">
        Page Not Found
      </h1>
      <p className="text-sm text-[#4A6062] max-w-sm mb-6 leading-relaxed">
        The healthcare page or portal resource you requested does not exist or may have been relocated.
      </p>

      <div className="flex items-center gap-3">
        <Link to="/">
          <Button variant="primary" size="md">
            Go to Home
          </Button>
        </Link>
        <Link to="/sign-in">
          <Button variant="outline" size="md">
            Sign In
          </Button>
        </Link>
      </div>
    </div>
  );
}
