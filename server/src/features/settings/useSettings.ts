import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import useSWR from "swr";
import { useConfirm } from "@/components/confirmation";
import { useLineStatus } from "@/features/line/line-data";
import { words } from "@/i18n/words";
import {
  apiErrorMessage,
  getJson,
  isAccessError,
  isMembershipAccessError,
  readApiError,
  swrOptions,
} from "@/lib/api";
import { copyTextSafe } from "@/lib/browser";
import { readFridgeSettings } from "@/lib/parsers";
import type { FridgeSettings, Language, MemberRole } from "@/lib/types";

export function useSettings({
  fridgeId,
  language,
  onFridgesChanged,
}: {
  fridgeId: string;
  language: Language;
  onFridgesChanged: () => void;
}) {
  const t = words[language];
  const navigate = useNavigate();
  const confirm = useConfirm();
  const baseUrl = `/api/fridges/${encodeURIComponent(fridgeId)}`;
  const state = useSWR(
    `${baseUrl}/settings`,
    (url) => getJson(url, readFridgeSettings),
    swrOptions,
  );
  const lineStatus = useLineStatus(`${baseUrl}/line`);
  const settings: FridgeSettings | null = isAccessError(state.error)
    ? null
    : (state.data ?? null);
  const loading = state.isLoading;
  const setSettings = (next: FridgeSettings) => {
    void state.mutate(next, { revalidate: false });
  };
  const loadSettings = async () => {
    await state.mutate();
  };
  const fetchFreshSettings = async () => {
    const fresh = await getJson(`${baseUrl}/settings`, readFridgeSettings);
    await state.mutate(fresh, { revalidate: false });
  };
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [nameInput, setName] = useState<string | null>(null);
  const name = nameInput ?? settings?.name ?? "";
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [copied, setCopied] = useState(false);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("member");

  async function saveFridgeName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (busy || !settings || !trimmed) return;
    setBusy(true);
    setNotice(null);
    setError(null);

    try {
      const res = await fetch(`${baseUrl}/settings`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      if (!res.ok) throw await readApiError(res);
      const updated = readFridgeSettings(await res.json());
      setSettings(updated);
      setName(null);
      setNotice(t.settingsSaved);
      toast.success(t.settingsSaved);
      onFridgesChanged();
    } catch (err) {
      const message = apiErrorMessage(err, language);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function saveGeminiKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = geminiKeyInput.trim();
    if (busy || !settings || !trimmed) return;
    setBusy(true);
    setNotice(null);
    setError(null);

    try {
      const res = await fetch(`${baseUrl}/settings`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gemini_api_key: trimmed }),
      });
      if (!res.ok) throw await readApiError(res);
      const updated = readFridgeSettings(await res.json());
      setSettings(updated);
      setGeminiKeyInput("");
      setNotice(t.settingsSaved);
      toast.success(t.settingsSaved);
    } catch (err) {
      const message = apiErrorMessage(err, language);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function clearGeminiKey() {
    if (busy || !settings) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`${baseUrl}/settings`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gemini_api_key: null }),
      });
      if (!res.ok) throw await readApiError(res);
      const updated = readFridgeSettings(await res.json());
      setSettings(updated);
      setNotice(t.settingsSaved);
      toast.success(t.settingsSaved);
    } catch (err) {
      const message = apiErrorMessage(err, language);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function rotateToken() {
    if (busy || !settings) return;
    if (!(await confirm(t.confirmRotateToken, t.rotateToken))) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`${baseUrl}/gateway-token/rotate`, {
        method: "POST",
        credentials: "same-origin",
      });
      if (!res.ok) throw await readApiError(res);
      const data = (await res.json()) as { gateway_token: string };
      setSettings({ ...settings, gatewayToken: data.gateway_token });
      setShowToken(true);
      setNotice(t.settingsSaved);
      toast.success(t.settingsSaved);
    } catch (err) {
      const message = apiErrorMessage(err, language);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function copyToken() {
    if (!settings) return;
    const ok = await copyTextSafe(settings.gatewayToken);
    if (ok) {
      setCopied(true);
      toast.success(t.copied);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      setShowToken(true);
      toast.error(t.actionFailed);
    }
  }

  async function inviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !inviteEmail.trim()) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`${baseUrl}/members`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          role: inviteRole,
        }),
      });
      if (!res.ok) throw await readApiError(res);
      setInviteEmail("");
      await fetchFreshSettings();
      setNotice(t.settingsSaved);
      toast.success(t.settingsSaved);
    } catch (err) {
      const message = apiErrorMessage(err, language);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function changeMemberRole(email: string, role: MemberRole) {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`${baseUrl}/members`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      if (!res.ok) throw await readApiError(res);
      try {
        await fetchFreshSettings();
      } catch (refreshError) {
        if (isMembershipAccessError(refreshError)) {
          toast.success(t.settingsSaved);
          onFridgesChanged();
          void navigate(`/fridges/${encodeURIComponent(fridgeId)}`, {
            replace: true,
          });
          return;
        }
        throw refreshError;
      }
      onFridgesChanged();
      setNotice(t.settingsSaved);
      toast.success(t.settingsSaved);
    } catch (err) {
      const message = apiErrorMessage(err, language);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(email: string) {
    if (busy) return;
    if (!(await confirm(t.confirmRemoveMember, t.removeMember))) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(
        `${baseUrl}/members/${encodeURIComponent(email)}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        },
      );
      if (!res.ok) throw await readApiError(res);
      try {
        await fetchFreshSettings();
      } catch (refreshError) {
        if (isMembershipAccessError(refreshError)) {
          toast.success(t.settingsSaved);
          onFridgesChanged();
          void navigate("/fridges", { replace: true });
          return;
        }
        throw refreshError;
      }
      setNotice(t.settingsSaved);
      toast.success(t.settingsSaved);
    } catch (err) {
      const message = apiErrorMessage(err, language);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function removeFridge() {
    if (busy) return;
    if (!(await confirm(t.confirmDeleteFridge, t.deleteFridge))) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(baseUrl, {
        method: "DELETE",
        credentials: "same-origin",
      });
      if (!res.ok) throw await readApiError(res);
      onFridgesChanged();
      void navigate("/fridges", { replace: true });
    } catch (err) {
      const message = apiErrorMessage(err, language);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return {
    t,
    settings,
    lineLinked: Boolean(lineStatus.data?.linked),
    loading,
    loadSettings,
    busy,
    notice,
    error,
    name,
    setName,
    geminiKeyInput,
    setGeminiKeyInput,
    showToken,
    setShowToken,
    copied,
    inviteEmail,
    setInviteEmail,
    inviteRole,
    setInviteRole,
    saveFridgeName,
    saveGeminiKey,
    clearGeminiKey,
    copyToken,
    rotateToken,
    changeMemberRole,
    removeMember,
    inviteMember,
    removeFridge,
  };
}

type SettingsController = ReturnType<typeof useSettings>;
export type SettingsView = SettingsController & {
  settings: NonNullable<SettingsController["settings"]>;
  language: Language;
  fridgeId: string;
  hasDevices: boolean;
};
