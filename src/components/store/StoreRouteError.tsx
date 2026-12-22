import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Link } from "@/lib/router-compat";
import { Button } from "@/components/ui/button";

export function StoreRouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-5 px-6 text-center">
      <h1 className="text-2xl font-semibold text-foreground">
        This store page did not load
      </h1>
      <p className="text-muted-foreground">
        Try loading it again, or browse the available templates.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button
          onClick={() => {
            void router.invalidate().then(reset);
          }}
        >
          Try again
        </Button>
        <Button variant="outline" asChild>
          <Link to="/store">Browse the store</Link>
        </Button>
      </div>
    </main>
  );
}
