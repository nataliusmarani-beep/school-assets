import { useCallback, useEffect, useMemo, useState } from "react";
import api, { formatErr } from "../lib/api";
import { useLang } from "../context/LangContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../components/ui/dialog";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";

const KINDS = ["building", "department"];

export default function MasterListsPage() {
  const { t } = useLang();
  const [kind, setKind] = useState("building");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [dialog, setDialog] = useState(null);     // { id?, name }
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    return api.get(`/options/${kind}/manage`).then((r) => setItems(r.data))
      .catch((e) => toast.error(formatErr(e))).finally(() => setLoading(false));
  }, [kind]);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => items.filter((i) => !q.trim() || i.name.toLowerCase().includes(q.trim().toLowerCase())), [items, q]);

  const save = async (extra = {}) => {
    setBusy(true);
    try {
      if (dialog.id) {
        const r = await api.put(`/options/${kind}/${dialog.id}`, { name: dialog.name });
        toast.success(r.data.merged ? t("ml_merged") : t("ml_renamed"));
      } else {
        await api.post(`/options/${kind}`, { name: dialog.name, ...extra });
        toast.success(t("ml_created"));
      }
      setDialog(null); load();
    } catch (e) {
      const d = e.response?.data?.detail;
      if (d && d.code === "similar_option") {
        setBusy(false);
        if (window.confirm(t("opt_confirm_new").replace("{name}", d.name) + "\n\n" + t("ml_similar") + " " + d.suggestions.join(", "))) return save({ allow_similar: true });
        return;
      }
      toast.error(formatErr(e));
    } finally { setBusy(false); }
  };

  const remove = async (i) => {
    if (!window.confirm(t("ml_delete_confirm").replace("{name}", i.name))) return;
    try { await api.delete(`/options/${kind}/${i.id}`); toast.success(t("ml_deleted")); load(); }
    catch (e) { toast.error(formatErr(e)); }
  };

  return (
    <div className="p-6 lg:p-10 max-w-[1000px] mx-auto" data-testid="master-lists-page">
      <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
        <div>
          <div className="label-mono mb-2">{t("ml_eyebrow")}</div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 mb-1">{t("ml_title")}</h1>
          <p className="text-sm text-slate-500 max-w-2xl">{t("ml_subtitle")}</p>
        </div>
        <Button onClick={() => setDialog({ name: "" })} className="rounded-none bg-slate-900" data-testid="ml-add">
          <Plus className="w-4 h-4 mr-2" strokeWidth={1.75} /> {kind === "building" ? t("ml_add_building") : t("ml_add_department")}
        </Button>
      </div>

      <div className="flex gap-2 mb-4">
        {KINDS.map((k) => (
          <button key={k} onClick={() => { setKind(k); setQ(""); }} data-testid={`ml-tab-${k}`}
            className={`px-4 py-2 text-sm border ${kind === k ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"}`}>
            {k === "building" ? t("building") : t("asset_department")}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 p-4 mb-4 relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-7 top-7" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("opt_search")} className="pl-9 rounded-none" data-testid="ml-search" />
      </div>

      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm" data-testid="ml-table">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left font-medium label-mono py-3 px-4">{t("ml_name")}</th>
              <th className="text-right font-medium label-mono py-3 px-4">{t("ml_used")}</th>
              <th className="py-3 px-4" />
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={3} className="text-center text-slate-500 py-12">{t("loading")}</td></tr>
              : shown.length === 0 ? <tr><td colSpan={3} className="text-center text-slate-500 py-12">{t("opt_none")}</td></tr>
              : shown.map((i) => (
                <tr key={i.id} className="border-b border-slate-100 hover:bg-slate-50" data-testid="ml-row">
                  <td className="py-3 px-4 font-medium text-slate-900">
                    <Link to={`/assets?${kind}=${encodeURIComponent(i.name)}`} className="hover:underline hover:text-blue-800" data-testid="ml-link">{i.name}</Link>
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-slate-700">{i.count}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button onClick={() => setDialog({ id: i.id, name: i.name })} className="text-slate-400 hover:text-slate-900 mr-3" title={t("cr_edit")} aria-label={t("cr_edit")}>
                      <Pencil className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <button onClick={() => remove(i)} className="text-slate-400 hover:text-rose-700" title={t("cr_delete")} aria-label={t("cr_delete")}>
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </td>
                </tr>))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!dialog} onOpenChange={(o) => { if (!o) setDialog(null); }}>
        <DialogContent className="rounded-none max-w-md">
          <DialogHeader><DialogTitle>{dialog?.id ? t("ml_edit") : (kind === "building" ? t("ml_add_building") : t("ml_add_department"))}</DialogTitle></DialogHeader>
          <Input autoFocus value={dialog?.name || ""} onChange={(e) => setDialog({ ...dialog, name: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Enter" && dialog?.name.trim()) save(); }} className="rounded-none" data-testid="ml-name-input" />
          {dialog?.id && <p className="text-xs text-slate-500">{t("ml_edit_hint")}</p>}
          <DialogFooter>
            <Button variant="outline" className="rounded-none" onClick={() => setDialog(null)}>{t("cancel")}</Button>
            <Button className="rounded-none bg-slate-900" disabled={busy || !dialog?.name.trim()} onClick={() => save()} data-testid="ml-save">{t("save_changes")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
