"use client";

import { useActionState } from "react";
import { type PublishFormState, importStatsAction } from "./actions";

export function StatsImportForm() {
  const [state, action, pending] = useActionState<PublishFormState, FormData>(
    importStatsAction,
    {},
  );
  return (
    <form action={action}>
      <label htmlFor="statsFile">YouTube Studio dışa aktarma dosyası (.zip ya da .csv)</label>
      <input id="statsFile" name="file" type="file" accept=".zip,.csv,text/csv" required />
      <button type="submit" disabled={pending}>
        {pending ? "İçe aktarılıyor..." : "İstatistikleri içe aktar"}
      </button>
      {state.error && <p className="error">{state.error}</p>}
      {state.ok && <p className="ok-text">{state.ok}</p>}
    </form>
  );
}
