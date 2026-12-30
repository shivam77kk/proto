import React from "react";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { LandingContent } from "@/components/landing/LandingSections";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <LandingNavbar />
      <LandingContent />
    </div>
  );
}
