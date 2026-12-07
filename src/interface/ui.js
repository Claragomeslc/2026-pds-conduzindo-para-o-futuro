import { Heading, Label, Text } from "@primer/react";
import { appointmentStatus } from "interface/api";

// Cabeçalho das páginas: uma linha pequena em cima (eyebrow), o título e
// um texto de apoio. Os botões (actions) ficam à direita.
export function PageTitle({ eyebrow, title, description, actions }) {
  return (
    <header className="pageTitle">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <Heading as="h1" className="pageTitle-heading">
          {title}
        </Heading>
        {description && (
          <Text as="p" className="pageTitle-description">
            {description}
          </Text>
        )}
      </div>
      {actions && <div className="pageTitle-actions">{actions}</div>}
    </header>
  );
}

// Círculo com as iniciais do nome (ex.: "Maria Clara Gomes" -> "MG")
export function Initials({ name = "", size = "medium" }) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] || "?";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";

  return (
    <span className={`initials initials-${size}`} aria-hidden="true">
      {(first + last).toUpperCase()}
    </span>
  );
}

// Bloco com o dia e o mês, usado nas listas de aulas
export function DateBlock({ date }) {
  const value = new Date(date);
  const month = value
    .toLocaleDateString("pt-BR", { month: "short" })
    .replace(".", "");

  return (
    <span className="dateBlock">
      <span className="dateBlock-day">{value.getDate()}</span>
      <span className="dateBlock-month">{month}</span>
    </span>
  );
}

// Cor da etiqueta de acordo com a situação da aula
const statusVariants = {
  reserved: "attention",
  pending_payment: "attention",
  booked: "success",
  completed: "done",
  canceled: "secondary",
  free: "accent",
};

export function StatusLabel({ status }) {
  return (
    <Label variant={statusVariants[status] || "default"}>
      {appointmentStatus[status] || status}
    </Label>
  );
}

// Mensagem para listas vazias
export function EmptyState({ title, children }) {
  return (
    <div className="emptyState">
      <Text as="p" className="emptyState-title">
        {title}
      </Text>
      {children && (
        <Text as="p" className="muted">
          {children}
        </Text>
      )}
    </div>
  );
}

// Horário no formato "14:00"
export function formatTime(date) {
  return new Date(date).toLocaleTimeString("pt-BR", { timeStyle: "short" });
}

// Data por extenso curta: "seg., 8 de dez."
export function formatDayLabel(date) {
  return new Date(date).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

// Primeiro nome: "Maria Clara Gomes" -> "Maria"
export function firstName(fullname = "") {
  return fullname.trim().split(/\s+/)[0] || "";
}

// Ícones simples em SVG (16x16), sem depender de biblioteca
const iconPaths = {
  location:
    "M8 1.5a4.5 4.5 0 0 0-4.5 4.5c0 3.2 4.5 8.5 4.5 8.5s4.5-5.3 4.5-8.5A4.5 4.5 0 0 0 8 1.5Zm0 6.25a1.75 1.75 0 1 1 0-3.5 1.75 1.75 0 0 1 0 3.5Z",
  check: "M3 8.5 6.5 12 13 4.5",
  alert: "M8 4.5v4M8 11v.5M8 1.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Z",
  star: "M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6L8 1.8Z",
  card: "M2 3.5h12v9H2zM4.5 6.5h3M4.5 9.5h5",
  back: "M10 3 5 8l5 5",
};

const filledIcons = ["location", "star"];

export function Icon({ name, className = "icon-muted" }) {
  const isFilled = filledIcons.includes(name);
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      className={`icon ${className}`}
      aria-hidden="true"
      fill={isFilled ? "currentColor" : "none"}
      stroke={isFilled ? "none" : "currentColor"}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}
