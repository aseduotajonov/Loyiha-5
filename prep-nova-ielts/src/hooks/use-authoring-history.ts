"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { documentSchema, type AuthorDocument } from "@/lib/ielts/model";
export function useAuthoringHistory(initial: AuthorDocument, key: string) {
  const [doc, setDoc] = useState(initial);
  const [saved, setSaved] = useState(false);
  const undoStack = useRef<AuthorDocument[]>([]);
  const redoStack = useRef<AuthorDocument[]>([]);
  const current = useRef(doc);
  const dirty = useRef(false);
  const change = useCallback((next: AuthorDocument) => {
    undoStack.current.push(current.current);
    if (undoStack.current.length > 50) undoStack.current.shift();
    redoStack.current = [];
    current.current = next;
    setDoc(next);
    dirty.current = true;
    setSaved(false);
  }, []);
  const undo = () => {
    const previous = undoStack.current.pop();
    if (previous) {
      redoStack.current.push(current.current);
      current.current = previous;
      setDoc(previous);
      dirty.current = true;
      setSaved(false);
    }
  };
  const redo = () => {
    const next = redoStack.current.pop();
    if (next) {
      undoStack.current.push(current.current);
      current.current = next;
      setDoc(next);
      dirty.current = true;
      setSaved(false);
    }
  };
  useEffect(() => {
    if (!dirty.current) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(key, JSON.stringify(doc));
        setSaved(true);
      } catch {
        setSaved(false);
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [doc, key]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    const navigation = (event: MouseEvent) => {
      const anchor =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        dirty.current &&
        anchor instanceof HTMLAnchorElement &&
        anchor.target !== "_blank" &&
        anchor.href !== location.href &&
        !confirm(
          "Leave the editor with unsaved changes? Browser recovery keeps your latest edits.",
        )
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener("click", navigation, true);
    return () => {
      window.removeEventListener("beforeunload", handler);
      document.removeEventListener("click", navigation, true);
    };
  }, []);
  function restore() {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = documentSchema.safeParse(JSON.parse(raw));
        if (parsed.success) change(parsed.data);
      }
    } catch {
      /* Keep the editor available if recovery storage is unavailable. */
    }
  }
  function markSaved() {
    dirty.current = false;
    setSaved(true);
    try {
      localStorage.removeItem(key);
    } catch {
      /* No recovery to clear. */
    }
  }
  return { doc, change, undo, redo, restore, markSaved, saved };
}
