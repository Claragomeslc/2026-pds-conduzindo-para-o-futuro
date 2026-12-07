import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import {
  Banner,
  Button,
  FormControl,
  Heading,
  Select,
  Stack,
  Text,
  Textarea,
} from "@primer/react";
import DefaultLayout from "interface/DefaultLayout";
import NeedLogin from "interface/NeedLogin";
import {
  callApi,
  errorText,
  formatDateTime,
  formatPrice,
  formatRegion,
  useUser,
} from "interface/api";

// Página do instrutor: perfil (RF16), avaliações, WhatsApp e agendamento
// nos horários livres (RF06 e RF07)
export default function InstructorPage() {
  const router = useRouter();
  const { username } = router.query;
  const { user, isLoading } = useUser();

  const [instructor, setInstructor] = useState(null);
  const [freeSlots, setFreeSlots] = useState([]);
  const [reviews, setReviews] = useState([]);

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
    }

    loadData();
  }, [user, username]);

  if (isLoading) {
    return <DefaultLayout>Carregando...</DefaultLayout>;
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
        <Banner variant="critical" title="Instrutor não encontrado" />
      </DefaultLayout>
    );
  }

  if (!instructor) {
    return <DefaultLayout>Carregando...</DefaultLayout>;
  }

  // Média das notas (1 a 5)
  let average = 0;
  if (reviews.length > 0) {
    const sum = reviews.reduce((total, review) => total + review.rating, 0);
    average = (sum / reviews.length).toFixed(1);
  }

  // Link do WhatsApp: só os números do telefone
  const phoneNumbers = (instructor.phone || "").replace(/\D/g, "");

  return (
    <DefaultLayout metadata={{ title: instructor.fullname }}>
      <Stack gap="normal">
        <Heading as="h1">{instructor.fullname}</Heading>

        <Text as="p">
          <strong>Categoria:</strong> {instructor.cnh_category}
          <br />
          <strong>Região:</strong> {formatRegion(instructor)}
          <br />
          <strong>Preço da aula:</strong> {formatPrice(instructor.lesson_price)}
          <br />
          <strong>Avaliação:</strong>{" "}
          {reviews.length > 0
            ? `${average} de 5 (${reviews.length} avaliações)`
            : "Ainda sem avaliações"}
        </Text>

        <Text as="p">{instructor.description || "Sem descrição."}</Text>

        {phoneNumbers && (
          <div>
            <Button
              as="a"
              href={`https://wa.me/55${phoneNumbers}`}
              target="_blank"
            >
              Conversar no WhatsApp
            </Button>
          </div>
        )}

        <Heading as="h2" variant="medium">
          Horários livres (próximos 30 dias)
        </Heading>

        {freeSlots.length === 0 && (
          <Text>
            Este instrutor não tem horários livres nos próximos 30 dias.
          </Text>
        )}

        <ul>
          {freeSlots.map((slot) => (
            <li key={`${slot.availability_id}-${slot.starts_at}`}>
              {formatSlot(slot)}
            </li>
          ))}
        </ul>

        {user.role === "student" && freeSlots.length > 0 && (
          <BookingForm instructor={instructor} freeSlots={freeSlots} />
        )}

        <Heading as="h2" variant="medium">
          Comentários dos alunos
        </Heading>
        {reviews.length === 0 && <Text>Nenhum comentário ainda.</Text>}
        {reviews.map((review) => (
          <Text as="p" key={review.id}>
            {"⭐".repeat(review.rating)} {review.comment}
          </Text>
        ))}
      </Stack>
    </DefaultLayout>
  );
}

// Formulário para o aluno agendar uma aula num horário livre
function BookingForm({ instructor, freeSlots }) {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const formData = new FormData(event.target);
    const slot = freeSlots[Number(formData.get("slot_index"))];

    const startsAt = new Date(slot.starts_at);
    const endsAt = new Date(slot.ends_at);

    // Duração da aula no formato "HH:MM"
    const minutes = (endsAt - startsAt) / 1000 / 60;
    const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
    const rest = String(minutes % 60).padStart(2, "0");

    const { ok, data } = await callApi("/api/v1/appointments", "POST", {
      instructor_id: instructor.id,
      class_category: instructor.cnh_category === "A" ? "A" : "B",
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      duration_time: `${hours}:${rest}`,
      price: instructor.lesson_price || 0,
      observations: formData.get("observations"),
    });

    if (!ok) {
      setErrorMessage(errorText(data));
      return;
    }

    router.push("/aulas");
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="normal">
        <Heading as="h2" variant="medium">
          Agendar aula
        </Heading>

        {errorMessage && (
          <Banner variant="critical" title="Erro" description={errorMessage} />
        )}

        <FormControl required>
          <FormControl.Label>Horário</FormControl.Label>
          <Select name="slot_index">
            {freeSlots.map((slot, index) => (
              <Select.Option
                key={`${slot.availability_id}-${slot.starts_at}`}
                value={String(index)}
              >
                {formatSlot(slot)}
              </Select.Option>
            ))}
          </Select>
        </FormControl>

        <FormControl>
          <FormControl.Label>Observações</FormControl.Label>
          <Textarea name="observations" />
        </FormControl>

        <div>
          <Button type="submit" variant="primary">
            Agendar
          </Button>
        </div>
      </Stack>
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

// Ex.: "05/12/2026 14:00 às 15:00"
function formatSlot(slot) {
  const endTime = new Date(slot.ends_at).toLocaleTimeString("pt-BR", {
    timeStyle: "short",
  });
  return `${formatDateTime(slot.starts_at)} às ${endTime}`;
}
