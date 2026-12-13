import type { FormEvent } from 'react';
import { MAX_MESSAGE_LENGTH, MAX_WORDS } from '../lib/generator.ts';
import { LENGTH_OPTIONS } from '../types.ts';
import type { GeneratorConfig, ThemeMode } from '../types.ts';

interface ConfigPanelProps {
  config: GeneratorConfig;
  onChange(next: GeneratorConfig): void;
  onGenerate(): void;
  ready: boolean;
  open: boolean;
  onOpenChange(open: boolean): void;
  counts: Record<number, number> | null;
}

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'auto', label: 'Automático (bíblicas primeiro)' },
  { value: 'biblicas', label: 'Bíblicas' },
  { value: 'animais', label: 'Animais' },
  { value: 'plantas_natureza', label: 'Plantas e natureza' },
];

export function ConfigPanel({ config, onChange, onGenerate, ready, open, onOpenChange, counts }: ConfigPanelProps) {
  const submit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    onGenerate();
  };

  return (
    <details className="config" open={open} onToggle={(e) => onOpenChange(e.currentTarget.open)}>
      <summary>Novo passatempo</summary>
      <form className="config-form" onSubmit={submit}>
        <fieldset className="field">
          <legend>Quantidade de letras</legend>
          <div className="seg" role="radiogroup" aria-label="Quantidade de letras">
            {LENGTH_OPTIONS.map((n) => (
              <label key={n} className="seg-item">
                <input type="radio" name="length" value={n} checked={config.length === n} onChange={() => onChange({ ...config, length: n })} />
                <span>{n} letras</span>
              </label>
            ))}
          </div>
          {counts && <p className="hint">Há {counts[config.length] ?? 0} palavras de {config.length} letras no banco.</p>}
        </fieldset>

        <div className="field">
          <label htmlFor="message">Palavra ou frase em destaque</label>
          <input
            id="message"
            type="text"
            value={config.message}
            maxLength={MAX_MESSAGE_LENGTH}
            placeholder="Ex.: O Senhor é o meu pastor"
            autoComplete="off"
            onChange={(e) => onChange({ ...config, message: e.target.value })}
          />
          <p className="hint">Ela também é criptografada, com os mesmos símbolos das palavras. Em branco, o passatempo fica sem mensagem.</p>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="count">Palavras auxiliares</label>
            <select id="count" value={config.count} onChange={(e) => onChange({ ...config, count: Number(e.target.value) })}>
              {Array.from({ length: MAX_WORDS }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="theme">Tema das palavras</label>
            <select id="theme" value={config.themeMode} onChange={(e) => onChange({ ...config, themeMode: e.target.value as ThemeMode })}>
              {THEME_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button className="btn btn-primary" type="submit" disabled={!ready}>
          {ready ? 'Gerar criptograma' : 'Carregando palavras…'}
        </button>
      </form>
    </details>
  );
}
