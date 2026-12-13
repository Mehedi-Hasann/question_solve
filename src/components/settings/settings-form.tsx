"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, RotateCcw, Download, Sun, Moon } from "lucide-react";
import { restoreDefaultSubjectsAction, updateProfileAction } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/components/toast-provider";
import type { Profile } from "@/types/database";

export function SettingsForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();

  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "bn">(
    profile.preferred_language ?? "en"
  );
  const [defaultDuration, setDefaultDuration] = useState(profile.default_exam_duration ?? 20);
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateProfileAction({
        full_name: fullName,
        preferred_language: preferredLanguage,
        default_exam_duration: defaultDuration,
      });

      if (!res.ok) {
        toast({ title: "Save failed", description: res.error, type: "error" });
        return;
      }

      toast({ title: "Settings updated", type: "success" });
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreDefaults = async () => {
    setRestoring(true);
    try {
      const res = await restoreDefaultSubjectsAction();
      if (!res.ok) {
        toast({ title: "Restore failed", description: res.error, type: "error" });
        return;
      }
      toast({
        title:
          res.addedCount > 0
            ? `Added ${res.addedCount} missing default subject(s)`
            : "All 10 default subjects are already present",
        type: "success",
      });
      router.refresh();
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader className="border-b border-slate-100 dark:border-slate-800">
          <CardTitle>Profile &amp; Exam Preferences</CardTitle>
          <CardDescription>
            Customize your account profile and default examination duration.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <Label htmlFor="set-email">Email Address</Label>
              <Input id="set-email" value={profile.email ?? ""} disabled />
            </div>

            <div>
              <Label htmlFor="set-name">Display Name</Label>
              <Input
                id="set-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="set-lang">Preferred Language</Label>
                <Select
                  id="set-lang"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as "en" | "bn")}
                >
                  <option value="en">English</option>
                  <option value="bn">বাংলা (Bengali)</option>
                </Select>
              </div>

              <div>
                <Label htmlFor="set-dur">Default Exam Duration (Minutes)</Label>
                <Input
                  id="set-dur"
                  type="number"
                  min={1}
                  max={300}
                  value={defaultDuration}
                  onChange={(e) => setDefaultDuration(Math.max(1, Number(e.target.value) || 20))}
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" loading={saving}>
                <Save className="h-4 w-4" />
                Save Preferences
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-slate-100 dark:border-slate-800">
          <CardTitle>Appearance &amp; Data Tools</CardTitle>
          <CardDescription>
            Switch light/dark theme, restore default subjects, or download a full JSON backup.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Color Theme ({theme === "dark" ? "Dark Mode" : "Light Mode"})
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Toggle between high-clarity light mode and eye-friendly dark mode.
              </p>
            </div>
            <Button variant="outline" onClick={toggleTheme}>
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              Switch to {theme === "dark" ? "Light" : "Dark"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Restore Default 10 Subjects
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Safely adds any missing default Bengali &amp; English subjects without affecting existing
                ones.
              </p>
            </div>
            <Button variant="outline" onClick={handleRestoreDefaults} loading={restoring}>
              <RotateCcw className="h-4 w-4" />
              Restore Defaults
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Full Question Bank Backup
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Download a complete JSON snapshot of all subjects and questions.
              </p>
            </div>
            <a href="/api/export?format=json&type=backup">
              <Button variant="primary">
                <Download className="h-4 w-4" />
                Download Backup
              </Button>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
