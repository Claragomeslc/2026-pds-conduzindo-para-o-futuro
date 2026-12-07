import { useState } from "react";
import { useRouter } from "next/router";
import NextLink from "next/link";
import {
  Banner,
  Button,
  FormControl,
  Heading,
  Stack,
  TextInput,
} from "@primer/react";
import DefaultLayout from "interface/DefaultLayout";
import { callApi, errorText } from "interface/api";

// RF04: página aberta pelo link do e-mail, onde o usuário cria a nova senha
export default function NewPasswordPage() {
  const router = useRouter();
  const { recoveryTokenId } = router.query;

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const formData = new FormData(event.target);
    const password = formData.get("password");

    if (password !== formData.get("password_confirmation")) {
      setErrorMessage("As senhas digitadas não são iguais.");
      return;
    }

    setIsLoading(true);

    try {
      const result = await callApi(
        `/api/v1/recovery/${recoveryTokenId}`,
        "PATCH",
        { password },
      );

      if (result.ok) {
        setIsSuccess(true);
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
    <DefaultLayout contentWidth="small" metadata={{ title: "Nova senha" }}>
      <Stack gap="normal">
        <Heading as="h1">Criar nova senha</Heading>

        {isSuccess ? (
          <Banner variant="success">
            <Banner.Title>Senha alterada com sucesso</Banner.Title>
            <Banner.Description>
              Você já pode entrar com a sua nova senha.
            </Banner.Description>
            <Banner.PrimaryAction as={NextLink} href="/login">
              Login
            </Banner.PrimaryAction>
          </Banner>
        ) : (
          <>
            {errorMessage && (
              <Banner
                variant="critical"
                title="Não foi possível alterar a senha"
                description={errorMessage}
              />
            )}

            <form onSubmit={handleSubmit}>
              <Stack gap="normal">
                <FormControl required>
                  <FormControl.Label>Nova senha</FormControl.Label>
                  <TextInput
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    block
                  />
                </FormControl>

                <FormControl required>
                  <FormControl.Label>Confirme a nova senha</FormControl.Label>
                  <TextInput
                    name="password_confirmation"
                    type="password"
                    autoComplete="new-password"
                    block
                  />
                </FormControl>

                <Button
                  type="submit"
                  variant="primary"
                  loading={isLoading}
                  disabled={!recoveryTokenId}
                  block
                >
                  Salvar nova senha
                </Button>
              </Stack>
            </form>
          </>
        )}
      </Stack>
    </DefaultLayout>
  );
}
