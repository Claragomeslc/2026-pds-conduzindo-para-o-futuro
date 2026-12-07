import { useEffect, useState } from "react";
import {
  Banner,
  Button,
  FormControl,
  Heading,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
} from "@primer/react";
import DefaultLayout from "interface/DefaultLayout";
import NeedLogin from "interface/NeedLogin";
import { callApi, errorText, useUser } from "interface/api";

// RF23: chamado de suporte (erro no sistema ou denúncia). O chamado fica
// salvo no sistema e a equipe recebe um aviso por e-mail.
export default function SupportPage() {
  const { user, isLoading } = useUser();
  const [type, setType] = useState("bug");
  const [people, setPeople] = useState([]);
  const [message, setMessage] = useState(null);

  // Pessoas que podem ser denunciadas: quem já teve aula marcada com o
  // usuário (o aluno vê os instrutores dele e o instrutor vê os alunos dele)
  useEffect(() => {
    if (!user) return;

    async function loadPeople() {
      const appointments = await callApi(
        "/api/v1/appointments/query",
        "POST",
        {},
      );
      const isInstructor = user.role === "instructor";
      const ids = new Set(
        (appointments.data.appointments || []).map((appointment) =>
          isInstructor ? appointment.student_id : appointment.instructor_id,
        ),
      );

      const users = await callApi("/api/v1/users/query", "POST", {
        sort: [{ fullname: "asc" }],
      });
      setPeople(
        (users.data.users || []).filter((person) => ids.has(person.id)),
      );
    }

    loadPeople();
  }, [user]);

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.target);

    const body = {
      type,
      subject: formData.get("subject"),
      description: formData.get("description"),
    };
    if (type === "report") {
      body.reported_user_id = formData.get("reported_user_id");
    }

    const { ok, data } = await callApi("/api/v1/support-tickets", "POST", body);

    if (ok) {
      setMessage({
        variant: "success",
        text: "Chamado enviado! A equipe vai analisar e responder.",
      });
      event.target.reset();
      setType("bug");
    } else {
      setMessage({ variant: "critical", text: errorText(data) });
    }
  }

  if (isLoading) {
    return <DefaultLayout>Carregando...</DefaultLayout>;
  }

  if (!user) {
    return (
      <DefaultLayout contentWidth="small" metadata={{ title: "Suporte" }}>
        <NeedLogin />
      </DefaultLayout>
    );
  }

  return (
    <DefaultLayout contentWidth="small" metadata={{ title: "Suporte" }}>
      <form onSubmit={handleSubmit}>
        <Stack gap="normal">
          <Heading as="h1">Fale com o suporte</Heading>

          {message && <Banner variant={message.variant} title={message.text} />}

          {user.role !== "student" && user.role !== "instructor" && (
            <Text>Somente alunos e instrutores podem abrir chamados.</Text>
          )}

          <FormControl required>
            <FormControl.Label>Tipo</FormControl.Label>
            <Select
              name="type"
              value={type}
              onChange={(event) => setType(event.target.value)}
              block
            >
              <Select.Option value="bug">Erro no sistema</Select.Option>
              <Select.Option value="report">Denúncia</Select.Option>
            </Select>
          </FormControl>

          {type === "report" && (
            <FormControl required>
              <FormControl.Label>Quem você quer denunciar?</FormControl.Label>
              {people.length === 0 ? (
                <Text>
                  Você só pode denunciar alguém com quem já teve aula marcada.
                </Text>
              ) : (
                <Select name="reported_user_id" block>
                  {people.map((person) => (
                    <Select.Option key={person.id} value={person.id}>
                      {person.fullname}
                    </Select.Option>
                  ))}
                </Select>
              )}
            </FormControl>
          )}

          <FormControl required>
            <FormControl.Label>Assunto</FormControl.Label>
            <TextInput name="subject" maxLength={150} block />
          </FormControl>

          <FormControl required>
            <FormControl.Label>Descrição</FormControl.Label>
            <Textarea name="description" block />
          </FormControl>

          <div>
            <Button type="submit" variant="primary">
              Enviar
            </Button>
          </div>
        </Stack>
      </form>
    </DefaultLayout>
  );
}
