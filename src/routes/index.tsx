// Front door — /
// Staff sign in to run lessons (/staff). The two touch screens in an immersive
// room open their own pages and enter the code the Host shows. Lessons are no
// longer listed or launched here: anyone could start a session from this page.
// Learners on tablets use "Join a class" (/join).

import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Digital Learning Portal" },
      { name: "description", content: "Immersive lessons across the host and touch screens." },
      { property: "og:title", content: "Digital Learning Portal" },
      { property: "og:description", content: "Immersive lessons across the host and touch screens." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FrontDoor,
});

function FrontDoor() {
  return (
    <div className="min-h-screen bg-immersive bg-grid flex flex-col items-center justify-center p-8 gap-12">
      <h1 className="text-5xl md:text-6xl font-extrabold text-glow text-center">Digital Learning Portal</h1>

      <div className="w-full max-w-2xl grid gap-4 md:grid-cols-2">
        <a href="/join">
          <Button className="w-full h-24 text-2xl uppercase tracking-widest font-extrabold">Join a class</Button>
        </a>
        <a href="/staff">
          <Button variant="outline" className="w-full h-24 text-2xl uppercase tracking-widest font-extrabold">Staff sign in</Button>
        </a>
      </div>

      <div className="text-center space-y-4">
        <div className="text-xs uppercase tracking-[0.4em] text-muted-foreground">Room touch screens</div>
        <div className="flex gap-4 justify-center">
          <a href="/screen/1">
            <Button variant="outline" className="h-14 px-8 text-lg uppercase tracking-widest">
              Touch screen 1
            </Button>
          </a>
          <a href="/screen/2">
            <Button variant="outline" className="h-14 px-8 text-lg uppercase tracking-widest">
              Touch screen 2
            </Button>
          </a>
        </div>
      </div>
    </div>
  );
}
