// Front door — /
// Staff sign in to run lessons (/staff). Learners on tablets and phones use
// "Join a class" (/join). Tutors with a lesson file use "Load your session" (/load). Lessons are not listed or launched here: anyone could
// start a session from this page. The immersive room's two touch screens are
// not linked from here either (learners tapped them by mistake): each touch
// screen PC keeps /screen/1 or /screen/2 as a bookmark or start page.

import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ScreendLogo } from "@/components/ScreendLogo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SCREEN'D" },
      { name: "description", content: "Immersive lessons across the host and touch screens." },
      { property: "og:title", content: "SCREEN'D" },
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
      <h1 className="text-center"><ScreendLogo size="clamp(2.4rem, 6vw, 4.2rem)" /></h1>

      <div className="w-full max-w-3xl grid gap-4 md:grid-cols-3">
        <a href="/join">
          <Button className="w-full h-24 text-2xl uppercase tracking-widest font-extrabold">Join a class</Button>
        </a>
        <a href="/load">
          <Button variant="outline" className="w-full h-24 text-2xl uppercase tracking-widest font-extrabold">Load your session</Button>
        </a>
        <a href="/staff">
          <Button variant="outline" className="w-full h-24 text-2xl uppercase tracking-widest font-extrabold">Staff sign in</Button>
        </a>
      </div>
    </div>
  );
}
