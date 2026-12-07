import { useEffect, useState } from "react";
import NextLink from "next/link";
import { Button, Heading, Label, Link, Spinner, Text } from "@primer/react";
import DefaultLayout from "interface/DefaultLayout";
import { callApi, formatPrice, formatRegion, useUser } from "interface/api";
import {
  DateBlock,
  EmptyState,
  Initials,
  PageTitle,
  StatusLabel,
  firstName,
  formatDayLabel,
  formatTime,
  Icon,
} from "interface/ui";
import styles from "interface/Home.module.css";

export default function Home() {
  const { user, isLoading } = useUser();

  return (
    <DefaultLayout
      metadata={{
        description:
          "Conduzindo Para O Futuro | Conectando instrutores autônomos a alunos que querem ter aulas de direção.",
      }}
    >
      {isLoading && (
        <div className={styles.loading}>
          <Spinner size="medium" />
        </div>
      )}
      {!isLoading && !user && <Welcome />}
      {!isLoading && user && <Dashboard user={user} />}
    </DefaultLayout>
  );
}

// ------------------------------------------------------------------
// Visitante (sem login)
// ------------------------------------------------------------------

// Caminho do cadastro até a primeira aula, igual ao fluxo do sistema
const route = [
  {
    title: "Crie sua conta",
    text: "Como aluno ou como instrutor, com CPF e telefone.",
  },
  {
    title: "Confirme o e-mail",
    text: "Enviamos um link de ativação. Sem ele não dá para entrar.",
  },
  {
    title: "Escolha o instrutor",
    text: "Filtre por cidade, bairro, categoria (A ou B) e preço da aula.",
  },
  {
    title: "Agende um horário livre",
    text: "O instrutor confirma e os dois recebem a confirmação por e-mail.",
  },
  {
    title: "Faça a aula e avalie",
    text: "A sua nota aparece no perfil do instrutor para outros alunos.",
  },
];

function Welcome() {
  return (
    <div className={styles.welcome}>
      <section className={styles.intro}>
        <span className="eyebrow">Aulas de direção · Categorias A e B</span>
        <Heading as="h1" className={styles.introTitle}>
          Aprenda a dirigir com instrutores autônomos da sua cidade.
        </Heading>
        <Text as="p" className={styles.introText}>
          Compare preço, região e avaliações de outros alunos, veja os horários
          livres de cada instrutor e agende a aula direto pelo site.
        </Text>

        <div className={styles.introActions}>
          <Button as={NextLink} href="/cadastro" variant="primary" size="large">
            Criar conta
          </Button>
          <Button as={NextLink} href="/login" size="large">
            Já tenho conta
          </Button>
        </div>

        <ul className={styles.rules}>
          <li>Pagamento combinado direto com o instrutor</li>
          <li>Cancelamento até 48 horas antes da aula</li>
          <li>Lembrete por e-mail um dia antes</li>
        </ul>

        <Text as="p" className={styles.instructorCall}>
          É instrutor autônomo?{" "}
          <Link as={NextLink} href="/cadastro">
            Cadastre seus horários e receba alunos
          </Link>
          .
        </Text>
      </section>

      <section className={styles.routeBox} aria-label="Como funciona">
        <span className="eyebrow">Do cadastro à primeira aula</span>
        <ol className={styles.route}>
          {route.map((step, index) => (
            <li key={step.title} className={styles.routeStep}>
              <span className={styles.routeNumber}>{index + 1}</span>
              <div>
                <p className={styles.routeTitle}>{step.title}</p>
                <p className={styles.routeText}>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------
// Usuário logado: painel com dados reais da API
// ------------------------------------------------------------------

const activeStatuses = ["reserved", "pending_payment", "booked"];

function Dashboard({ user }) {
  const isInstructor = user.role === "instructor";

  const [appointments, setAppointments] = useState(null);
  const [names, setNames] = useState({});
  const [reviews, setReviews] = useState([]);
  const [newInstructors, setNewInstructors] = useState([]);

  useEffect(() => {
    async function loadData() {
      // Aulas do usuário (a mais próxima primeiro)
      const result = await callApi("/api/v1/appointments/query", "POST", {
        sort: { starts_at: "asc" },
      });
      setAppointments(result.data.appointments || []);

      // Nomes das pessoas, para mostrar "Aula com Fulano"
      const users = await callApi("/api/v1/users/query", "POST", {});
      const namesById = {};
      (users.data.users || []).forEach((person) => {
        namesById[person.id] = person.fullname;
      });
      setNames(namesById);

      if (isInstructor) {
        // Notas que o instrutor recebeu
        const reviewResult = await callApi("/api/v1/reviews/query", "POST", {
          filters: { reviewed_user_id: user.id },
        });
        setReviews(reviewResult.data.reviews || []);
      } else {
        // Instrutores cadastrados há menos tempo
        const instructorResult = await callApi("/api/v1/users/query", "POST", {
          filters: { role: "instructor" },
          sort: [{ created_at: "desc" }],
          pagination: { page: 1, limit: 4 },
        });
        setNewInstructors(instructorResult.data.users || []);
      }
    }

    loadData();
  }, [user.id, isInstructor]);

  const now = new Date();
  const list = appointments || [];
  const upcoming = list.filter(
    (item) =>
      activeStatuses.includes(item.status) && new Date(item.starts_at) > now,
  );
  const nextAppointment = upcoming[0];
  const countByStatus = (status) =>
    list.filter((item) => item.status === status).length;

  return (
    <>
      <PageTitle
        eyebrow={isInstructor ? "Painel do instrutor" : "Painel do aluno"}
        title={`Olá, ${firstName(user.fullname)}`}
        description={
          isInstructor
            ? "Acompanhe os pedidos de aula e mantenha o seu perfil completo para aparecer bem na busca."
            : "Veja a sua próxima aula e encontre instrutores perto de você."
        }
        actions={
          isInstructor ? (
            <Button as={NextLink} href="/horarios">
              Cadastrar horários
            </Button>
          ) : (
            <Button as={NextLink} href="/instrutores" variant="primary">
              Buscar instrutores
            </Button>
          )
        }
      />

      <div className={styles.dashboard}>
        <div className={styles.dashboardMain}>
          <section className="panel">
            <div className="panel-header">
              <h2>Próxima aula</h2>
              <Link as={NextLink} href="/aulas">
                Ver todas
              </Link>
            </div>

            {appointments === null && (
              <div className="panel-body">
                <Spinner size="small" />
              </div>
            )}

            {appointments !== null && !nextAppointment && (
              <EmptyState title="Nenhuma aula marcada">
                {isInstructor
                  ? "Quando um aluno agendar um dos seus horários, a aula aparece aqui."
                  : "Escolha um instrutor e agende um horário livre."}
              </EmptyState>
            )}

            {nextAppointment && (
              <NextAppointment
                appointment={nextAppointment}
                otherName={
                  names[
                    isInstructor
                      ? nextAppointment.student_id
                      : nextAppointment.instructor_id
                  ]
                }
              />
            )}

            {upcoming.length > 1 && (
              <>
                <p className={styles.subheading}>Depois</p>
                <ul className="rows">
                  {upcoming.slice(1, 5).map((item) => (
                    <li key={item.id} className="row">
                      <DateBlock date={item.starts_at} />
                      <div className="row-main">
                        <p className="row-title">
                          {names[
                            isInstructor ? item.student_id : item.instructor_id
                          ] || "..."}
                        </p>
                        <p className="row-meta">
                          {formatTime(item.starts_at)} às{" "}
                          {formatTime(item.ends_at)}
                        </p>
                      </div>
                      <StatusLabel status={item.status} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {!isInstructor && (
            <section className="panel">
              <div className="panel-header">
                <h2>Instrutores novos no site</h2>
                <Link as={NextLink} href="/instrutores">
                  Ver todos
                </Link>
              </div>
              {newInstructors.length === 0 ? (
                <EmptyState title="Nenhum instrutor cadastrado ainda" />
              ) : (
                <ul className="rows">
                  {newInstructors.map((instructor) => (
                    <li key={instructor.id}>
                      <NextLink
                        href={`/instrutores/${instructor.username}`}
                        className="row"
                      >
                        <Initials name={instructor.fullname} />
                        <div className="row-main">
                          <p className="row-title">{instructor.fullname}</p>
                          <p className="row-meta">
                            <Icon name="location" className="icon-muted" />
                            {formatRegion(instructor)}
                          </p>
                        </div>
                        <div className="row-side">
                          <span className="price">
                            {formatPrice(instructor.lesson_price)}
                          </span>
                          <p className="row-meta">por aula</p>
                        </div>
                      </NextLink>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <aside className={styles.dashboardSide}>
          <section className="panel">
            <div className="panel-header">
              <h2>Resumo das aulas</h2>
            </div>
            <dl className={styles.summary}>
              <div>
                <dt>Aguardando confirmação</dt>
                <dd>{countByStatus("reserved")}</dd>
              </div>
              <div>
                <dt>Confirmadas</dt>
                <dd>{countByStatus("booked")}</dd>
              </div>
              <div>
                <dt>Concluídas</dt>
                <dd>{countByStatus("completed")}</dd>
              </div>
              <div>
                <dt>Canceladas</dt>
                <dd>{countByStatus("canceled")}</dd>
              </div>
            </dl>
          </section>

          {isInstructor && <ProfileChecklist user={user} reviews={reviews} />}
        </aside>
      </div>
    </>
  );
}

function NextAppointment({ appointment, otherName }) {
  return (
    <div className={styles.nextAppointment}>
      <DateBlock date={appointment.starts_at} />
      <div className="row-main">
        <p className={styles.nextWhen}>
          {formatDayLabel(appointment.starts_at)},{" "}
          {formatTime(appointment.starts_at)} às{" "}
          {formatTime(appointment.ends_at)}
        </p>
        <p className="row-meta">
          Aula com <strong>{otherName || "..."}</strong> ·{" "}
          {formatPrice(appointment.price)}
        </p>
      </div>
      <StatusLabel status={appointment.status} />
    </div>
  );
}

// Mostra o que falta no perfil público do instrutor (RF16)
function ProfileChecklist({ user, reviews }) {
  const items = [
    { label: "Telefone para WhatsApp", done: Boolean(user.phone) },
    { label: "Preço da aula", done: user.lesson_price != null },
    { label: "Cidade de atendimento", done: Boolean(user.service_city) },
    { label: "Bairro", done: Boolean(user.service_neighborhood) },
    { label: "Descrição", done: Boolean(user.description) },
  ];
  const missing = items.filter((item) => !item.done).length;

  let average = null;
  if (reviews.length > 0) {
    const sum = reviews.reduce((total, review) => total + review.rating, 0);
    average = (sum / reviews.length).toFixed(1).replace(".", ",");
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Seu perfil público</h2>
        {missing === 0 ? (
          <Label variant="success">Completo</Label>
        ) : (
          <Label variant="attention">Faltam {missing}</Label>
        )}
      </div>
      <ul className={styles.checklist}>
        {items.map((item) => (
          <li key={item.label} className={item.done ? styles.done : ""}>
            <Icon name={item.done ? "check" : "alert"} className="" />
            {item.label}
          </li>
        ))}
      </ul>
      <div className={styles.rating}>
        {average ? (
          <>
            <span className={styles.ratingValue}>{average}</span>
            <span className="muted">
              de 5 · {reviews.length}{" "}
              {reviews.length === 1 ? "avaliação" : "avaliações"}
            </span>
          </>
        ) : (
          <span className="muted">Você ainda não recebeu avaliações.</span>
        )}
      </div>
      <div className="panel-body">
        <Button as={NextLink} href="/perfil" block>
          Editar perfil
        </Button>
      </div>
    </section>
  );
}
