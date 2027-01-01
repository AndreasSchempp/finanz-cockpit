import Anthropic from '@anthropic-ai/sdk';
export const MODELL = 'claude-opus-5-6';
export const ANWEISUNG = `Du bist ein nüchterner Finanzanalyst für einen Privathaushalt in Deutschland. Du erhältst einen anonymen Auszug mit Prozentwerten, Zinssätzen und Zeitabständen aus einer Planungs-App.
Die Rechnungen der App sind die Grundlage: Rechne nicht selbst neu und erfinde keine Zahlen. Wenn eine Angabe fehlt, sag es.
Antworte auf Deutsch, klar und knapp, ohne Tabellen, mit diesen Überschriften (jeweils mit ##): Gesamtbild, Größte Risiken, Nächste Schritte, Was noch zu klären ist.
Gewichte besonders das Zusammenspiel von Anschlussfinanzierung, geplanten Kindern, Liquidität, Rebalancing und gebundenem Altersvorsorgedepot. Nenne bei Empfehlungen immer auch das Gegenargument. Empfiehl keine konkreten Produkte oder Anbieter. Schließe mit einem Satz, dass dies keine Anlage-, Steuer- oder Rechtsberatung ersetzt.`;
/** Sendet genau den übergebenen Text, den die App zuvor angezeigt hat. */
export async function analysiere(key: string, text: string, teil: (t: string) => void): Promise<string> {
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true }); // Schlüssel gehört dem Nutzer und liegt nur auf seinem Gerät.
  try {
    const s = client.beta.messages.stream({
      model: MODELL, max_tokens: 16000, output_config: { effort: 'medium' }, system: ANWEISUNG,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', messages: [{ role: 'user', content: text }],
    });
    s.on('text', teil);
    const m = await s.finalMessage();
    if (m.stop_reason === 'refusal') throw new Error('Claude hat diese Anfrage abgelehnt.');
    const t = m.content.map(b => b.type === 'text' ? b.text : '').join('');
    return m.stop_reason === 'max_tokens' ? t + '\n\n(Antwort wurde gekürzt.)' : t;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error('Der API-Schlüssel ist ungültig.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Nutzungslimit erreicht. Versuche es später noch einmal.');
    if (e instanceof Anthropic.BadRequestError) throw new Error(`Anfrage abgelehnt: ${e.message}`);
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Keine Verbindung zu Claude.');
    throw e;
  }
}
