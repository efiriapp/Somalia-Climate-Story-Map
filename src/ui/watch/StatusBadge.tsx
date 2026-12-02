/**
 * Status colours are reserved for state (the dataviz status palette). Each
 * status is drawn as a dot with a soft halo of the same colour and always sits
 * next to a text label, or carries one for screen readers, so status is never
 * read from colour alone. "Dry season" (neutral) is a hollow ring so it also
 * differs by shape. Text stays in the normal ink colour.
 */
export type StatusTone = 'good' | 'warning' | 'critical' | 'wet' | 'neutral';

export const STATUS_COLOR: Record<StatusTone, string> = {
  good: '#0ca30c',
  warning: '#e09c00',
  critical: '#d03b3b',
  wet: '#2a78d6',
  neutral: '#8a8a85',
};

export function StatusIcon({ tone, size = 16, label }: { tone: StatusTone; size?: number; label?: string }) {
  const color = STATUS_COLOR[tone];
  return (
    <svg
      className="status-icon"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {label ? <title>{label}</title> : null}
      <circle cx="8" cy="8" r="7.5" fill={color} fillOpacity={0.2} />
      {tone === 'neutral' ? (
        <circle cx="8" cy="8" r="3" fill="none" stroke={color} strokeWidth="1.8" />
      ) : (
        <circle cx="8" cy="8" r="3.75" fill={color} />
      )}
    </svg>
  );
}

export function StatusBadge({ tone, label, hint }: { tone: StatusTone; label: string; hint?: string }) {
  return (
    <span className={`status-badge status-${tone}`} title={hint}>
      <StatusIcon tone={tone} />
      <span>{label}</span>
    </span>
  );
}

export function StatusLegend({ items }: { items: { tone: StatusTone; label: string; hint: string }[] }) {
  return (
    <ul className="status-legend">
      {items.map((item) => (
        <li key={item.label}>
          <StatusIcon tone={item.tone} />
          <span>
            <strong>{item.label}</strong> {item.hint}
          </span>
        </li>
      ))}
    </ul>
  );
}
