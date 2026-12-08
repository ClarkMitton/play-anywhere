// "Blank session": a new, empty session that opens in the designer. Admins
// only, beside Create in the library (moved here from the old Lessons tab).

import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CATEGORIES, LEVELS, hasLevels } from "@/lib/categories";

export function BlankSessionDialog({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (lesson: { id: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("30");
  const [formUrl, setFormUrl] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setTitle("");
    setDescription("");
    setDuration("30");
    setFormUrl("");
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const save = async () => {
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    setSaving(true);
    const { data, error: err } = await supabase
      .from("lessons")
      .insert({
        title: title.trim(),
        description: description.trim() || null,
        estimated_duration_mins: parseInt(duration) || 30,
        ms_form_url: formUrl.trim() || null,
        category: category || null,
        level: hasLevels(category) ? level || null : null,
        slots: [],
        resource_bucket: [],
      })
      .select()
      .single();
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    reset();
    onCreate(data as { id: string });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="bg-card border-border max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-2xl font-extrabold">Blank session</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs text-muted-foreground">
              Title *
            </Label>
            <Input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
              placeholder="e.g. Introduction to Anatomy"
              className="bg-background/60 border-border focus-visible:border-[color:var(--cyan)] focus-visible:ring-[color:var(--cyan)]"
            />
          </div>

          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs text-muted-foreground">
              Description
            </Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="One line on what it is"
              className="bg-background/60 border-border focus-visible:border-[color:var(--cyan)] focus-visible:ring-[color:var(--cyan)]"
            />
          </div>

          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs text-muted-foreground">
              Duration (mins)
            </Label>
            <Input
              type="number"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              min={1}
              max={240}
              className="bg-background/60 border-border focus-visible:border-[color:var(--cyan)] focus-visible:ring-[color:var(--cyan)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Subject</Label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full h-9 bg-background border border-border rounded-md px-2">
                <option value="">No subject</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            {hasLevels(category) && (
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Level</Label>
                <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full h-9 bg-background border border-border rounded-md px-2">
                  <option value="">No level</option>
                  {LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs text-muted-foreground">
              MS Forms URL
            </Label>
            <Input
              value={formUrl}
              onChange={(e) => setFormUrl(e.target.value)}
              placeholder="https://forms.office.com/…"
              className="bg-background/60 border-border focus-visible:border-[color:var(--cyan)] focus-visible:ring-[color:var(--cyan)]"
            />
          </div>

          {error && (
            <div className="text-destructive text-sm uppercase tracking-widest">{error}</div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={save}
            disabled={saving || !title.trim()}
            className="uppercase tracking-widest"
          >
            {saving ? "Creating…" : "Create & Design"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
