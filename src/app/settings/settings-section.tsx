import { useState } from "react";
import { Input } from "../../../components/ui/input";
import { useEnvironmentProviders, experimental_useProviders, experimental_useRpcQuery } from "@get-bb/plugin-sdk/app";
import { Button } from "../../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { PROVIDER_ID_PATTERN, absentProviderIds, iconsContract } from "../../shared/contract";
import { DEFAULT_LANGUAGE } from "../../shared/i18n";
import { LanguageProvider, strings } from "../strings";
import { errorMessage } from "./model";
import { needsReload, ProviderRow } from "./provider-row";
import { SetsManager } from "./sets-manager";

/** The plugin's settings page: providers with their icons, then the sets. */
export function SettingsSection() {
  const query = experimental_useRpcQuery({ contract: iconsContract, method: "state", input: null });
  const providers = experimental_useProviders();
  const environments = useEnvironmentProviders();
  const [manual, setManual] = useState("");

  if (query.error && !query.data) {
    const s = strings();
    return (
      <div className="flex flex-col items-start gap-2 text-sm" role="alert">
        <p className="text-destructive">{s.loadFailed(errorMessage(query.error, DEFAULT_LANGUAGE))}</p>
        <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
          {s.retry}
        </Button>
      </div>
    );
  }
  if (!query.data || providers.status === "loading") {
    return <p className="text-sm text-muted-foreground">{strings().loading}</p>;
  }

  const state = query.data;
  const s = strings(state.language);
  const list = [...(providers.status === "ready" ? providers.providers : [])];
  const extra = new Set([...Object.keys(state.assignments), manual.trim()]);
  const available = environments.providers.flatMap((env) => {
    if (env.machineProviderId) extra.add(`machine:${env.machineProviderId}`);
    const id = `environment:${env.id}`;
    extra.delete(id);
    return PROVIDER_ID_PATTERN.test(id) ? [{ ...env, id }] : [];
  });
  const scoped = [...extra].filter(id => id.includes(":") && PROVIDER_ID_PATTERN.test(id))
    .map(id => ({ id, displayName: id }));
  const rows = [...list, ...available, ...scoped];
  const absent = absentProviderIds(state, rows);
  const absentTitle = providers.status === "ready" ? s.notInBb : s.assignmentsTitle;
  const reloadPending = Object.keys(state.assignments).some((id) => needsReload(id, state));

  return (
    <LanguageProvider language={state.language}>
    <div className="flex flex-col gap-4">
      {reloadPending ? (
        <p role="status" className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          {s.otherDevicesNotice}
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>{s.providersTitle}</CardTitle>
          <CardDescription>{s.providersDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          {providers.status === "error" ? (
            <p className="text-sm text-destructive">{s.providersUnavailable}</p>
          ) : null}
          <ul className="divide-y divide-border">
            {rows.map((provider) => (
              <ProviderRow key={provider.id} provider={provider} state={state} />
            ))}
          </ul>
          <label htmlFor="agent-icons-provider" className="block text-sm">
            {s.byId}
            <Input id="agent-icons-provider" value={manual} placeholder="machine:my-provider" onChange={event => setManual(event.target.value)} />
          </label>
          {absent.length > 0 ? (
            <section aria-label={absentTitle} className="mt-4">
              <h3 className="text-sm font-medium">{absentTitle}</h3>
              <ul className="divide-y divide-border">
                {absent.map((id) => (
                  <ProviderRow key={id} provider={{ id }} state={state} absent />
                ))}
              </ul>
            </section>
          ) : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{s.setsTitle}</CardTitle>
          <CardDescription>{s.setsDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <SetsManager state={state} providers={rows} />
        </CardContent>
      </Card>
    </div>
    </LanguageProvider>
  );
}
