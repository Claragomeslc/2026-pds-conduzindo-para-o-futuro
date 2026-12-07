import { useEffect, useState } from "react";
import {
  Banner,
  Button,
  FormControl,
  Select,
  Spinner,
  TextInput,
} from "@primer/react";
import DefaultLayout from "interface/DefaultLayout";
import NeedLogin from "interface/NeedLogin";
import { callApi, errorText, formatPrice, useUser } from "interface/api";
import {
  DateBlock,
  EmptyState,
  PageTitle,
  StatusLabel,
  formatTime,
} from "interface/ui";
import styles from "interface/Classes.module.css";

// RF22: lista de aulas do aluno ou do instrutor
// RF09/RF10: cancelar | RF17: avaliar depois da aula
export default function ClassesPage() {
  const { user, isLoading } = useUser();
  const [appointments, setAppointments] = useState([]);
  const [names, setNames] = useState({});
  const [reviewedIds, setReviewedIds] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  // Quando este número muda, as aulas são carregadas de novo
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!user) return;

    async function loadData() {
      // Aulas do usuário logado (a mais próxima primeiro)
      const result = await callApi("/api/v1/appointments/query", "POST", {
        sort: { starts_at: "asc" },
      });
      setAppointments(result.data.appointments || []);

      // Nomes de todos os usuários, para mostrar "Aula com Fulano"
      const users = await callApi("/api/v1/users/query", "POST", {});
      const namesById = {};
      users.data.users.forEach((person) => {
        namesById[person.id] = person.fullname;
      });
      setNames(namesById);

      // Aulas que eu já avaliei (para esconder o botão de avaliar)
      const reviews = await callApi("/api/v1/reviews/query", "POST", {
        filters: { reviewer_user_id: user.id },
      });
      setReviewedIds(
        (reviews.data.reviews || []).map((review) => review.appointment_id),
      );
    }

    loadData();
  }, [user, reloadCount]);

  function reload() {
    setReloadCount(reloadCount + 1);
  }

  async function changeStatus(appointment, status) {
    setErrorMessage("");
    const body = { status };

    if (status === "canceled") {
      const reason = window.prompt("Qual o motivo do cancelamento?");
      if (!reason) return;
      body.canceled_reason = reason;
    }

    const { ok, data } = await callApi(
      `/api/v1/appointments/${appointment.id}`,
      "PATCH",
      body,
    );
    if (!ok) {
      setErrorMessage(errorText(data));
      return;
    }
    reload();
  }

  const now = new Date();
  const isInstructor = user?.role === "instructor";
  const upcoming = appointments.filter(
    (item) =>
      ["reserved", "pending_payment", "booked"].includes(item.status) &&
      new Date(item.ends_at) > now,
  );
  // Histórico: o resto, do mais recente para o mais antigo
  const history = appointments
    .filter((item) => !upcoming.includes(item))
    .reverse();

  function renderRow(appointment) {
    const otherPersonId = isInstructor
      ? appointment.student_id
      : appointment.instructor_id;
    const status = appointment.status;
    const canReview =
      status === "completed" && !reviewedIds.includes(appointment.id);

    return (
      <li key={appointment.id} className={styles.item}>
        <div className="row">
          <DateBlock date={appointment.starts_at} />
          <div className="row-main">
            <p className="row-title">
              {names[otherPersonId] || "..."}{" "}
              <span className="muted">
                · {isInstructor ? "aluno" : "instrutor"}
              </span>
            </p>
            <p className="row-meta">
              {formatTime(appointment.starts_at)} às{" "}
              {formatTime(appointment.ends_at)} ·{" "}
              {formatPrice(appointment.price)}
            </p>
            {appointment.observations && (
              <p className="row-meta">“{appointment.observations}”</p>
            )}
            {appointment.canceled_reason && (
              <p className="row-meta">
                Motivo do cancelamento: {appointment.canceled_reason}
              </p>
            )}
          </div>
          <div className={styles.actions}>
            <StatusLabel status={status} />
            <div className={styles.buttons}>
              {isInstructor && status === "reserved" && (
                <Button
                  size="small"
                  variant="primary"
                  onClick={() => changeStatus(appointment, "booked")}
                >
                  Confirmar
                </Button>
              )}
              {isInstructor && status === "booked" && (
                <Button
                  size="small"
                  onClick={() => changeStatus(appointment, "completed")}
                >
                  Concluir
                </Button>
              )}
              {(status === "reserved" || status === "booked") && (
                <Button
                  size="small"
                  variant="danger"
                  onClick={() => changeStatus(appointment, "canceled")}
                >
                  Cancelar
                </Button>
              )}
            </div>
          </div>
        </div>

        {canReview && (
          <ReviewForm
            appointment={appointment}
            reviewedUserId={otherPersonId}
            reviewedName={names[otherPersonId]}
            onDone={reload}
          />
        )}
      </li>
    );
  }

  return (
    <DefaultLayout metadata={{ title: "Minhas aulas" }}>
      <PageTitle
        eyebrow={isInstructor ? "Agenda do instrutor" : "Agenda do aluno"}
        title="Minhas aulas"
        description="Cancelamentos só podem ser feitos com pelo menos 48 horas de antecedência."
      />

      {isLoading && <Spinner size="medium" />}
      {!isLoading && !user && <NeedLogin />}

      {errorMessage && (
        <div className={styles.error}>
          <Banner
            variant="critical"
            title="Não foi possível alterar a aula"
            description={errorMessage}
          />
        </div>
      )}

      {user && (
        <div className={styles.sections}>
          <section className="panel">
            <div className="panel-header">
              <h2>Próximas</h2>
              <span className="muted">{upcoming.length}</span>
            </div>
            {upcoming.length === 0 ? (
              <EmptyState title="Nenhuma aula marcada">
                {isInstructor
                  ? "Os pedidos dos alunos aparecem aqui para você confirmar."
                  : "Escolha um instrutor e peça um horário livre."}
              </EmptyState>
            ) : (
              <ul className="rows">{upcoming.map(renderRow)}</ul>
            )}
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>Histórico</h2>
              <span className="muted">{history.length}</span>
            </div>
            {history.length === 0 ? (
              <EmptyState title="Nada por aqui ainda">
                Aulas concluídas e canceladas ficam guardadas aqui.
              </EmptyState>
            ) : (
              <ul className="rows">{history.map(renderRow)}</ul>
            )}
          </section>
        </div>
      )}
    </DefaultLayout>
  );
}

// RF17: avaliação de 1 a 5 estrelas com comentário
function ReviewForm({ appointment, reviewedUserId, reviewedName, onDone }) {
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.target);

    const { ok, data } = await callApi("/api/v1/reviews", "POST", {
      appointment_id: appointment.id,
      reviewed_user_id: reviewedUserId,
      rating: Number(formData.get("rating")),
      comment: formData.get("comment"),
    });

    if (!ok) {
      setErrorMessage(errorText(data));
      return;
    }
    onDone();
  }

  return (
    <form onSubmit={handleSubmit} className={styles.review}>
      <p className={styles.reviewTitle}>
        Como foi a aula com {reviewedName || "essa pessoa"}?
      </p>
      <div className={styles.reviewFields}>
        <FormControl>
          <FormControl.Label>Nota</FormControl.Label>
          <Select name="rating" defaultValue="5">
            <Select.Option value="5">5 · Excelente</Select.Option>
            <Select.Option value="4">4 · Boa</Select.Option>
            <Select.Option value="3">3 · Regular</Select.Option>
            <Select.Option value="2">2 · Ruim</Select.Option>
            <Select.Option value="1">1 · Péssima</Select.Option>
          </Select>
        </FormControl>
        <FormControl className={styles.reviewComment}>
          <FormControl.Label>Comentário</FormControl.Label>
          <TextInput name="comment" placeholder="Opcional" block />
        </FormControl>
        <Button type="submit">Enviar avaliação</Button>
      </div>
      {errorMessage && <p className={styles.reviewError}>{errorMessage}</p>}
    </form>
  );
}
