import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import NextLink from "next/link";
import {
  Banner,
  Button,
  FormControl,
  Link,
  Spinner,
  Textarea,
} from "@primer/react";
import DefaultLayout from "interface/DefaultLayout";
import NeedLogin from "interface/NeedLogin";
import {
  callApi,
  errorText,
  formatPrice,
  formatRegion,
  useUser,
} from "interface/api";
import {
  EmptyState,
  Initials,
  formatDayLabel,
  formatTime,
  Icon,
} from "interface/ui";
import styles from "interface/Instructors.module.css";

const categoryNames = {
  A: "Categoria A (moto)",
  B: "Categoria B (carro)",
  AB: "Categorias A e B",
};

// Página do instrutor: perfil (RF16), avaliações, WhatsApp e agendamento
// nos horários livres (RF06 e RF07)
export default function InstructorPage() {
  const router = useRouter();
  const { username } = router.query;
  const { user, isLoading } = useUser();

  const [instructor, setInstructor] = useState(null);
  const [freeSlots, setFreeSlots] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [names, setNames] = useState({});

  useEffect(() => {
    if (!user || !username) return;

    async function loadData() {
      // Dados do instrutor
      const users = await callApi("/api/v1/users/query", "POST", {
        filters: { username, role: "instructor" },
      });
      const instructorFound = users.data.users[0];
      setInstructor(instructorFound || false);
      if (!instructorFound) return;

      // Horários livres do instrutor nos próximos 30 dias (some o que já
      // tem aula marcada)
      const today = new Date();
      const limit = new Date();
      limit.setDate(limit.getDate() + 30);
      const result = await callApi(
        `/api/v1/instructors/${username}/availabilities/free-slots`,
        "POST",
        { from: toDateText(today), to: toDateText(limit) },
      );
      setFreeSlots(result.data.slots || []);

      // Avaliações recebidas pelo instrutor
      const reviewResult = await callApi("/api/v1/reviews/query", "POST", {
        filters: { reviewed_user_id: instructorFound.id },
      });
      setReviews(reviewResult.data.reviews || []);

      // Nomes de quem avaliou
      const everyone = await callApi("/api/v1/users/query", "POST", {});
      const namesById = {};
      (everyone.data.users || []).forEach((person) => {
        namesById[person.id] = person.fullname;
      });
      setNames(namesById);
    }

    loadData();
  }, [user, username]);

  if (isLoading || (user && instructor === null)) {
    return (
      <DefaultLayout>
        <Spinner size="medium" />
      </DefaultLayout>
    );
  }

  if (!user) {
    return (
      <DefaultLayout>
        <NeedLogin />
      </DefaultLayout>
    );
  }

  if (instructor === false) {
    return (
      <DefaultLayout>
        <Banner
          variant="critical"
          title="Instrutor não encontrado"
          description="O endereço pode estar errado ou a conta foi desativada."
        />
      </DefaultLayout>
    );
  }

  // Média das notas (1 a 5)
  let average = null;
  if (reviews.length > 0) {
    const sum = reviews.reduce((total, review) => total + review.rating, 0);
    average = (sum / reviews.length).toFixed(1).replace(".", ",");
  }

  // Link do WhatsApp: só os números do telefone
  const phoneNumbers = (instructor.phone || "").replace(/\D/g, "");
  const since = new Date(instructor.created_at).getFullYear();

  return (
    <DefaultLayout metadata={{ title: instructor.fullname }}>
      <p>
        <Link as={NextLink} href="/instrutores">
          <Icon name="back" /> Voltar para a busca
        </Link>
      </p>

      <section className={`panel ${styles.profileHeader}`}>
        <Initials name={instructor.fullname} size="large" />
        <div className={styles.profileInfo}>
          <h1>{instructor.fullname}</h1>
          <ul className={styles.profileFacts}>
            <li>
              <Icon name="location" className="icon-muted" />
              {formatRegion(instructor)}
            </li>
            <li>
              <Icon name="card" className="icon-muted" />
              {categoryNames[instructor.cnh_category] ||
                `Categoria ${instructor.cnh_category}`}
            </li>
            <li>
              <Icon name="star" className="icon-muted" />
              {average
                ? `${average} (${reviews.length} ${reviews.length === 1 ? "avaliação" : "avaliações"})`
                : "Sem avaliações"}
            </li>
            <li>No site desde {since}</li>
          </ul>
        </div>
        <div className={styles.profilePrice}>
          <span className="muted">Aula a partir de</span>
          <strong>{formatPrice(instructor.lesson_price)}</strong>
          {phoneNumbers && (
            <div className={styles.profileActions}>
              <Button
                as="a"
                href={`https://wa.me/55${phoneNumbers}`}
                target="_blank"
                rel="noreferrer"
                size="small"
              >
                Conversar no WhatsApp
              </Button>
            </div>
          )}
        </div>
      </section>

      <div className={styles.profileLayout}>
        <div className={styles.column}>
          <section className="panel">
            <div className="panel-header">
              <h2>Sobre</h2>
            </div>
            <div className="panel-body">
              <p className={styles.about}>
                {instructor.description || (
                  <span className="muted">
                    Este instrutor ainda não escreveu uma descrição.
                  </span>
                )}
              </p>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>Avaliações dos alunos</h2>
              {average && <span className="muted">Média {average} de 5</span>}
            </div>
            {reviews.length === 0 ? (
              <EmptyState title="Nenhuma avaliação ainda">
                As notas aparecem aqui depois das aulas concluídas.
              </EmptyState>
            ) : (
              <ul className="rows">
                {reviews.map((review) => (
                  <li key={review.id} className="row">
                    <Initials
                      name={names[review.reviewer_user_id] || "?"}
                      size="small"
                    />
                    <div className="row-main">
                      <p className="row-title">
                        {names[review.reviewer_user_id] || "Aluno"}{" "}
                        <span
                          className={styles.stars}
                          aria-label={`${review.rating} de 5`}
                        >
                          {"★".repeat(review.rating)}
                        </span>
                      </p>
                      {review.comment && (
                        <p className="row-meta">{review.comment}</p>
                      )}
                    </div>
                    <span className={styles.reviewDate}>
                      {new Date(review.created_at).toLocaleDateString("pt-BR")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <BookingPanel
          instructor={instructor}
          freeSlots={freeSlots}
          canBook={user.role === "student"}
        />
      </div>
    </DefaultLayout>
  );
}

// Horários livres agrupados por dia. O aluno escolhe um e agenda.
function BookingPanel({ instructor, freeSlots, canBook }) {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  // { "2026-12-08": [slot, slot], ... } mantendo a posição na lista
  const days = {};
  freeSlots.forEach((slot, index) => {
    const key = toDateText(new Date(slot.starts_at));
    if (!days[key]) days[key] = [];
    days[key].push({ ...slot, index });
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const formData = new FormData(event.target);
    const slotIndex = formData.get("slot_index");
    if (slotIndex === null) {
      setErrorMessage("Escolha um dos horários livres.");
      return;
    }
    const slot = freeSlots[Number(slotIndex)];

    const startsAt = new Date(slot.starts_at);
    const endsAt = new Date(slot.ends_at);

    // Duração da aula no formato "HH:MM"
    const minutes = (endsAt - startsAt) / 1000 / 60;
    const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
    const rest = String(minutes % 60).padStart(2, "0");

    setIsSending(true);
    const { ok, data } = await callApi("/api/v1/appointments", "POST", {
      instructor_id: instructor.id,
      class_category: instructor.cnh_category === "A" ? "A" : "B",
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      duration_time: `${hours}:${rest}`,
      price: instructor.lesson_price || 0,
      observations: formData.get("observations"),
    });
    setIsSending(false);

    if (!ok) {
      setErrorMessage(errorText(data));
      return;
    }

    router.push("/aulas");
  }

  return (
    <form onSubmit={handleSubmit} className="panel">
      <div className="panel-header">
        <h2>{canBook ? "Agendar aula" : "Horários livres"}</h2>
        <span className="muted">Próximos 30 dias</span>
      </div>

      {freeSlots.length === 0 ? (
        <EmptyState title="Sem horários livres">
          Este instrutor não tem horários livres nos próximos 30 dias.
        </EmptyState>
      ) : (
        <div className={styles.days}>
          {Object.entries(days).map(([day, slots]) => (
            <div key={day}>
              <p className={styles.dayLabel}>
                {formatDayLabel(slots[0].starts_at)}
              </p>
              <div className={styles.slots}>
                {slots.map((slot) =>
                  canBook ? (
                    <label
                      key={`${slot.availability_id}-${slot.starts_at}`}
                      className={styles.slot}
                    >
                      <input
                        type="radio"
                        name="slot_index"
                        value={String(slot.index)}
                      />
                      <span>
                        {formatTime(slot.starts_at)}–{formatTime(slot.ends_at)}
                      </span>
                    </label>
                  ) : (
                    <span
                      key={`${slot.availability_id}-${slot.starts_at}`}
                      className={styles.slotReadOnly}
                    >
                      {formatTime(slot.starts_at)}–{formatTime(slot.ends_at)}
                    </span>
                  ),
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {canBook && freeSlots.length > 0 && (
        <div className={styles.bookingFooter}>
          <FormControl>
            <FormControl.Label>Observações (opcional)</FormControl.Label>
            <Textarea
              name="observations"
              rows={2}
              placeholder="Ex.: é a minha primeira aula"
              block
            />
          </FormControl>

          {errorMessage && (
            <Banner
              variant="critical"
              title="Não foi possível agendar"
              description={errorMessage}
            />
          )}

          <Button type="submit" variant="primary" loading={isSending} block>
            Pedir agendamento · {formatPrice(instructor.lesson_price)}
          </Button>
          <p className={styles.bookingNote}>
            O instrutor precisa confirmar. O pagamento é combinado direto com
            ele, e dá para cancelar até 48 horas antes.
          </p>
        </div>
      )}
    </form>
  );
}

// Data no formato AAAA-MM-DD, no horário local
function toDateText(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
