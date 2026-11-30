import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/require-roles";
import { createClient } from "@/lib/supabase/server";
import { AreaHeader } from "@/components/area/area-header";
import { Convite, type ConviteItem } from "@/components/profissional/convite";
import { dataCurta, type PacienteVinculado } from "@/lib/diario";
import { formatarDataHora } from "@/lib/agenda";
import areaStyles from "@/components/area/area.module.css";
import consultas from "@/components/area/consultas.module.css";
import styles from "@/components/area/diario.module.css";

export const metadata: Metadata = {
  title: "Meus pacientes · Mente em Equilíbrio",
};

async function Content() {
  const { name, email, verificado } = await requireRole("profissional");
  const displayName = name?.trim() || email || "";

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("meus_pacientes");
  if (error) console.error("Erro ao buscar pacientes:", error);
  const pacientes = (error ? [] : (data ?? [])) as PacienteVinculado[];
  let convites: ConviteItem[] = [];
  if (verificado) {
    const { data: lista, error: erroLista } = await supabase.rpc("listar_convites");
    if (erroLista) console.error("Erro ao buscar convites:", erroLista);
    const agora = Date.now();
    convites = ((erroLista ? [] : (lista ?? [])) as Omit<ConviteItem, "status">[]).map(
      (c): ConviteItem => ({
        ...c,
        status: c.cancelado_em
          ? "cancelado"
          : c.usado_em
            ? "usado"
            : new Date(c.expira_em).getTime() <= agora
              ? "expirado"
              : "pendente",
      }),
    );
  }

  let convites: ConviteItem[] = [];
  if (verificado) {
    const { data: lista, error: erroLista } = await supabase.rpc("listar_convites");
    if (erroLista) console.error("Erro ao buscar convites:", erroLista);
    const agora = Date.now();
    convites = ((erroLista ? [] : (lista ?? [])) as Omit<ConviteItem, "status">[]).map(
      (c): ConviteItem => ({
        ...c,
        status: c.cancelado_em
          ? "cancelado"
          : c.usado_em
            ? "usado"
            : new Date(c.expira_em).getTime() <= agora
              ? "expirado"
              : "pendente",
      }),
    );
  }

  return (
    <>
      <AreaHeader displayName={displayName} />
      <main className={areaStyles.container}>
        <Link href="/profissional" className={consultas.back}>
          ← Voltar ao início
        </Link>
        <div>
          <h1 className={areaStyles.title}>Meus pacientes</h1>
          <p className={areaStyles.lead}>
            Pacientes vinculados a você por convite.
          </p>
        </div>

        {error && (
          <p className={`${styles.msg} ${styles.msgErr}`} role="alert">
            Não foi possível carregar seus pacientes agora. Tente novamente em instantes.
          </p>
        )}

        {verificado ? (
          <Convite convites={convites} />
        ) : (
          <p className={areaStyles.notice}>
            Os convites ficam disponíveis depois que o seu registro profissional for validado.
          </p>
        )}

        <section aria-labelledby="lista-pacientes">
          <h2 id="lista-pacientes" className={styles.cardTitle} style={{ marginBottom: 12 }}>
            Pacientes
          </h2>

          {pacientes.length === 0 ? (
            <p className={styles.empty}>
              Você ainda não tem pacientes vinculados. Eles aparecem aqui quando agendam com você ou usam o seu
              código de convite.
            </p>
          ) : (
            <ul className={styles.list}>
              {pacientes.map((p) => {
                const algum = p.diario_compartilhado || p.checkins_compartilhado;
                return (
                  <li key={p.paciente_id} className={styles.entry}>
                    <div className={styles.entryHead}>
                      <div>
                        <p className={styles.name}>{p.nome}</p>
                        <p className={styles.muted}>
                          Paciente desde {dataCurta(p.desde)} ·{" "}
                          {p.proxima_consulta
                            ? `próxima consulta: ${formatarDataHora(p.proxima_consulta)}`
                            : "sem consulta marcada"}
                        </p>
                      </div>
                      <div className={styles.chips}>
                        <span className={`${styles.chip} ${p.diario_compartilhado ? styles.chipOn : styles.chipOff}`}>
                          Diário {p.diario_compartilhado ? "compartilhado" : "não compartilhado"}
                        </span>
                        <span className={`${styles.chip} ${p.checkins_compartilhado ? styles.chipOn : styles.chipOff}`}>
                          Check-ins {p.checkins_compartilhado ? "compartilhados" : "não compartilhados"}
                        </span>
                      </div>
                    </div>

                    {algum ? (
                      <Link href={`/profissional/pacientes/${p.paciente_id}`} className={styles.link}>
                        Ver o que o paciente compartilhou →
                      </Link>
                    ) : (
                      <p className={styles.muted}>O paciente ainda não compartilhou dados com você.</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}

export default function PacientesPage() {
  return (
    <div className={areaStyles.page} data-role="profissional">
      <Suspense fallback={<p className={areaStyles.loading}>Carregando…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}