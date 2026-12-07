import { useState } from "react";
import {
  Banner,
  Button,
  FormControl,
  Heading,
  Link,
  Stack,
  Text,
  TextInput,
} from "@primer/react";
import DefaultLayout from "interface/DefaultLayout";
import { callApi, errorText } from "interface/api";

// RF04: o usuário informa o e-mail e recebe um link para criar uma nova senha
export default function RequestRecoveryPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setIsLoading(true);
    setErrorMessage("");

    const formData = new FormData(event.target);

    try {
      const result = await callApi("/api/v1/recovery", "POST", {
        email: formData.get("email"),
      });

      if (result.ok) {
        // A API sempre responde a mesma mensagem, exista o e-mail ou não
        setSuccessMessage(result.data.message);
      } else {
        setErrorMessage(errorText(result.data));
      }
    } catch {
      setErrorMessage(
        "Não foi possível conectar ao servidor. Tente novamente.",
      );
    }

    setIsLoading(false);
  }

  return (
    <DefaultLayout contentWidth="small" metadata={{ title: "Recuperar senha" }}>
      <Stack gap="normal">
        <Heading as="h1">Recuperar senha</Heading>

        {successMessage ? (
          <Banner
            variant="success"
            title="Verifique o seu e-mail"
            description={successMessage}
          />
        ) : (
          <>
            <Text as="p">
              Informe o e-mail da sua conta. Vamos enviar um link para você
              criar uma nova senha.
            </Text>

            {errorMessage && (
              <Banner
                variant="critical"
                title="Não foi possível enviar o link"
                description={errorMessage}
              />
            )}

            <form onSubmit={handleSubmit}>
              <Stack gap="normal">
                <FormControl required>
                  <FormControl.Label>E-mail</FormControl.Label>
                  <TextInput
                    name="email"
                    type="email"
                    autoComplete="email"
                    block
                  />
                </FormControl>

                <Button
                  type="submit"
                  variant="primary"
                  loading={isLoading}
                  block
                >
                  Enviar link
                </Button>
              </Stack>
            </form>
          </>
        )}

        <Text>
          Lembrou a senha? <Link href="/login">Voltar para o login</Link>
        </Text>
      </Stack>
    </DefaultLayout>
  );
}
