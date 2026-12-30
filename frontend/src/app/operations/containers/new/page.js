"use client";

import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ContainerForm } from "@/components/operations/ContainerForm";

export default function AddContainerPage() {
  return (
    <DashboardShell
      requiredRole="OperationManager"
      pageTitle="Add New Container"
      pageSubtitle="Register a container shipment with customer, carrier, port route & ETA"
    >
      <ContainerForm mode="create" />
    </DashboardShell>
  );
}
