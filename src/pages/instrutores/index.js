import { useEffect, useState } from "react";
import NextLink from "next/link";
import {
  Banner,
  Button,
  FormControl,
  Label,
  Select,
  Spinner,
  TextInput,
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
import { EmptyState, Initials, PageTitle, Icon } from "interface/ui";
import styles from "interface/Instructors.module.css";

const categoryNames = { A: "Moto", B: "Carro", AB: "Moto e carro" };

// RF22: lista de instrutores com filtros por cidade, bairro, categoria e preço
export default function InstructorsPage() {
  const { user, isLoading } = useUser();
  const [instructors, setInstructors] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [filters, setFilters] = useState({});

  // Busca os instrutores quando a página abre e sempre que os filtros mudam
  useEffect(() => {
    if (!user) return;

    async function search() {
      const { ok, data } = await callApi("/api/v1/users/query", "POST", {
        filters: { ...filters, role: "instructor" },
        sort: [{ fullname: "asc" }],
      });

      if (!ok) {
        setErrorMessage(errorText(data));
        return;
      }
      setErrorMessage("");
      setInstructors(data.users);
    }

    search();
  }, [user, filters]);

  function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.target);

    // Só manda para a API os filtros que foram preenchidos
    const newFilters = {};
    for (const name of [
      "fullname",
      "service_city",
      "service_neighborhood",
      "cnh_category",
    ]) {
      const value = formData.get(name);
      if (value) newFilters[name] = value;
    }

    // Preço mínimo e máximo vão juntos no filtro lesson_price
    const minPrice = formData.get("min_price");
    const maxPrice = formData.get("max_price");
    if (minPrice || maxPrice) {
      newFilters.lesson_price = {};
      if (minPrice) newFilters.lesson_price.min = minPrice;
      if (maxPrice) newFilters.lesson_price.max = maxPrice;
    }

    setFilters(newFilters);
  }

  function clearFilters(event) {
    event.target.form.reset();
    setFilters({});
  }

  const hasFilters = Object.keys(filters).length > 0;

  return (
    <DefaultLayout metadata={{ title: "Instrutores" }}>
      <PageTitle
        eyebrow="Buscar"
        title="Instrutores"
        description="Veja quem atende na sua região, o preço da aula e os horários livres de cada um."
      />

      {isLoading && <Spinner size="medium" />}
      {!isLoading && !user && <NeedLogin />}

      {user && (
        <div className={styles.layout}>
          <form onSubmit={handleSubmit} className={`panel ${styles.filters}`}>
            <div className="panel-header">
              <h2>Filtros</h2>
            </div>
            <div className={styles.filterFields}>
              <FormControl>
                <FormControl.Label>Nome</FormControl.Label>
                <TextInput name="fullname" block />
              </FormControl>
              <FormControl>
                <FormControl.Label>Cidade</FormControl.Label>
                <TextInput
                  name="service_city"
                  placeholder="Ex.: Ponta Grossa"
                  block
                />
              </FormControl>
              <FormControl>
                <FormControl.Label>Bairro</FormControl.Label>
                <TextInput
                  name="service_neighborhood"
                  placeholder="Ex.: Centro"
                  block
                />
              </FormControl>
              <FormControl>
                <FormControl.Label>Categoria</FormControl.Label>
                <Select name="cnh_category" block>
                  <Select.Option value="">Todas</Select.Option>
                  <Select.Option value="A">A (moto)</Select.Option>
                  <Select.Option value="B">B (carro)</Select.Option>
                </Select>
              </FormControl>
              <div className={styles.priceRange}>
                <FormControl>
                  <FormControl.Label>Preço de (R$)</FormControl.Label>
                  <TextInput name="min_price" type="number" min="0" block />
                </FormControl>
                <FormControl>
                  <FormControl.Label>até (R$)</FormControl.Label>
                  <TextInput name="max_price" type="number" min="0" block />
                </FormControl>
              </div>
              <Button type="submit" variant="primary" block>
                Aplicar filtros
              </Button>
              {hasFilters && (
                <Button
                  type="button"
                  variant="invisible"
                  onClick={clearFilters}
                >
                  Limpar filtros
                </Button>
              )}
            </div>
          </form>

          <section className="panel">
            <div className="panel-header">
              <h2>
                {instructors === null
                  ? "Buscando..."
                  : `${instructors.length} ${
                      instructors.length === 1
                        ? "instrutor encontrado"
                        : "instrutores encontrados"
                    }`}
              </h2>
              <span className="muted">Ordem alfabética</span>
            </div>

            {errorMessage && (
              <div className="panel-body">
                <Banner
                  variant="critical"
                  title="Não foi possível buscar"
                  description={errorMessage}
                />
              </div>
            )}

            {instructors?.length === 0 && (
              <EmptyState title="Nenhum instrutor com esses filtros">
                Tente outra cidade ou aumente a faixa de preço.
              </EmptyState>
            )}

            {instructors?.length > 0 && (
              <ul className="rows">
                {instructors.map((instructor) => (
                  <li key={instructor.id}>
                    <InstructorRow instructor={instructor} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </DefaultLayout>
  );
}

function InstructorRow({ instructor }) {
  return (
    <NextLink href={`/instrutores/${instructor.username}`} className="row">
      <Initials name={instructor.fullname} />
      <div className="row-main">
        <p className="row-title">
          {instructor.fullname}{" "}
          <Label variant="secondary" className={styles.category}>
            {categoryNames[instructor.cnh_category] ||
              `Cat. ${instructor.cnh_category}`}
          </Label>
        </p>
        <p className="row-meta">
          <Icon name="location" className="icon-muted" />
          {formatRegion(instructor)}
        </p>
        {instructor.description && (
          <p className={styles.description}>{instructor.description}</p>
        )}
      </div>
      <div className="row-side">
        <span className="price">{formatPrice(instructor.lesson_price)}</span>
        <p className="row-meta">por aula</p>
      </div>
    </NextLink>
  );
}
