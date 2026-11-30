import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, Plus } from "lucide-react";
import { toast } from "sonner";
import api, { formatErr } from "../../lib/api";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

/**
 * Pick list fed by a master list on the server (/options/<kind>): search, pick, or register a missing value.
 * No free typing into the field itself, so spelling and capitalisation stay the same across assets.
 */
export default function OptionField({ kind, label, value, onChange, t, testid, placeholder }) {
  const [options, setOptions] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const boxRef = useRef(null);

  const load = () => api.get(`/options/${kind}`).then((r) => { setOptions(r.data); setLoaded(true); }).catch(() => setLoaded(true));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [kind]);
  useEffect(() => {
    const close = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const query = q.trim().toLowerCase();
  const matches = useMemo(() => (query ? options.filter((n) => n.toLowerCase().includes(query)) : options), [options, query]);
  const exactQuery = options.some((n) => n.toLowerCase() === query.replace(/\s+/g, " "));
  const pick = (n) => { onChange(n); setOpen(false); setQ(""); };

  const register = async (extra = {}) => {
    setBusy(true);
    try {
      const r = await api.post(`/options/${kind}`, { name: q.trim(), ...extra });
      await load();
      pick(r.data.name);
    } catch (e) {
      const d = e.response?.data?.detail;
      if (d && d.code === "similar_option") {
        if (window.confirm(t("opt_confirm_use").replace("{name}", d.name).replace("{list}", d.suggestions.join(", ")).replace("{first}", d.suggestions[0]))) pick(d.suggestions[0]);
        else if (window.confirm(t("opt_confirm_new").replace("{name}", d.name))) { setBusy(false); return register({ allow_similar: true }); }
      } else toast.error(formatErr(e));
    } finally { setBusy(false); }
  };

  return (
    <div className="relative" ref={boxRef} data-testid={`${testid}-field`}>
      <Label className="label-mono">{label}</Label>
      <div className="relative mt-2">
        <Input readOnly value={value || ""} placeholder={placeholder || t("opt_pick")} data-testid={testid}
          onClick={() => setOpen((o) => !o)} className="rounded-none pr-9 cursor-pointer bg-white" />
        <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
      </div>
      {open && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-300 shadow-md" data-testid={`${testid}-popover`}>
          <div className="relative border-b border-slate-200">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("opt_search")} data-testid={`${testid}-search`}
              className="w-full h-10 pl-9 pr-3 text-sm outline-none" />
          </div>
          <div className="max-h-56 overflow-y-auto">
            {value && <button type="button" onClick={() => pick("")} className="w-full text-left px-3 py-2 text-sm text-slate-500 hover:bg-slate-50 border-b border-slate-100">{t("opt_clear")}</button>}
            {!loaded ? <div className="px-3 py-2 text-sm text-slate-400">…</div> :
              matches.length === 0 ? <div className="px-3 py-2 text-sm text-slate-500">{t("opt_none")}</div> :
              matches.map((n) => (
                <button key={n} type="button" onClick={() => pick(n)} data-testid={`${testid}-option`}
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-50 border-b border-slate-100 last:border-0 ${n === value ? "bg-slate-50 font-medium" : ""}`}>{n}</button>
              ))}
          </div>
          {query && !exactQuery && (
            <button type="button" disabled={busy} onClick={() => register()} data-testid={`${testid}-create`}
              className="w-full text-left px-3 py-2 text-sm text-blue-800 hover:bg-blue-50 border-t border-slate-200 inline-flex items-center gap-2">
              <Plus className="w-4 h-4" /> {t("opt_register").replace("{name}", q.trim())}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
