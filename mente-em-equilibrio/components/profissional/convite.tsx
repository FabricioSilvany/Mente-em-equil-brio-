"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { dataCurta } from "@/lib/diario";
import styles from "../area/diario.module.css";

export type ConviteItem = {
  codigo: string;
  apelido: string | null;
  criado_em: string;
  expira_em: string;
  usado_em: string | null;
  cancelado_em: string | null;
  usado_por_nome: string | null;
  status: "pendente" | "usado" | "cancelado" | "expirado";
};

type Msg = { tipo: "erro" | "ok"; texto: string } | null;

const ROTULOS: Record<ConviteItem["status"], string> = {
  pendente: "Aguardando",
  usado: "Usado",
  cancelado: "Cancelado",
  expirado: "Expirado",
};

export function Convite({ convites }: { convites: ConviteItem[] }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [origem, setOrigem] = useState("");
  const [apelido, setApelido] = useState("");
  const [novo, setNovo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);

  useEffect(() => {
    setOrigem(window.location.origin);
  }, []);

  const linkDe = (codigo: string) => `${origem}/?convite=${codigo}`;

  async function gerar() {
    setOcupado("gerar");
    setMsg(null);
    const { data, error } = await supabase.rpc("criar_convite", { p_apelido: apelido });
    setOcupado(null);

    if (error) {
      console.error("Erro ao criar convite:", error);
      setMsg({
        tipo: "erro",
        texto: error.code === "P0001" ? error.message : "Não foi possível gerar o convite agora.",
      });
      return;
    }
    setNovo(data as string);
    setApelido("");
    router.refresh();
  }

  async function cancelar(codigo: string) {
    if (!window.confirm("Cancelar este convite? O código deixará de funcionar.")) return;
    setOcupado(codigo);
    setMsg(null);
    const { error } = await supabase.rpc("cancelar_convite", { p_codigo: codigo });
    setOcupado(null);

    if (error) {
      console.error("Erro ao cancelar convite:", error);
      setMsg({
        tipo: "erro",
        texto: error.code === "P0001" ? error.message : "Não foi possível cancelar agora.",
      });
      return;
    }
    if (novo === codigo) setNovo(null);
    setMsg({ tipo: "ok", texto: "Convite cancelado." });
    router.refresh();
  }

  async function copiar(texto: string, rotulo: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setMsg({ tipo: "ok", texto: `${rotulo} copiado.` });
    } catch {
      setMsg({ tipo: "erro", texto: "Não foi possível copiar. Selecione o texto e copie manualmente." });
    }
  }

  const textoZap = (codigo: string) =>
    `Olá! Para criar sua conta no Mente em Equilíbrio, use este convite: ${linkDe(codigo)} (código: ${codigo})`;

  return (
    <>
      <section className={styles.card} aria-labelledby="convite-titulo">
        <h2 id="convite-titulo" className={styles.cardTitle}>
          Convidar um paciente
        </h2>
        <p className={styles.muted}>
          O paciente só consegue criar a conta com um convite seu, e já entra vinculado a você. Cada código serve
          para um cadastro e vale por 7 dias.
        </p>

        <div className={styles.inline}>
          <input
            className={styles.input}
            style={{ textTransform: "none", letterSpacing: "normal" }}
            value={apelido}
            onChange={(e) => setApelido(e.target.value)}
            maxLength={60}
            placeholder="Para quem é? (opcional, só você vê)"
            aria-label="Para quem é este convite (opcional)"
          />
          <button type="button" className={styles.btn} onClick={gerar} disabled={ocupado === "gerar"}>
            {ocupado === "gerar" ? "Gerando…" : "Gerar convite"}
          </button>
        </div>

        {novo && (
          <>
            <p className={styles.code} aria-live="polite">
              {novo}
            </p>
            <p className={styles.muted} style={{ overflowWrap: "anywhere" }}>
              {linkDe(novo)}
            </p>
            <div className={styles.inline}>
              <button type="button" className={styles.btnGhost} onClick={() => copiar(linkDe(novo), "Link")}>
                Copiar link
              </button>
              <button type="button" className={styles.btnGhost} onClick={() => copiar(novo, "Código")}>
                Copiar código
              </button>
              <a
                className={styles.btnGhost}
                style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}
                href={`https://wa.me/?text=${encodeURIComponent(textoZap(novo))}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Enviar por WhatsApp
              </a>
            </div>
            <p className={styles.muted}>Passe o convite só para o paciente que você quer vincular.</p>
          </>
        )}

        {msg && (
          <p className={`${styles.msg} ${msg.tipo === "erro" ? styles.msgErr : styles.msgOk}`} role="alert">
            {msg.texto}
          </p>
        )}
      </section>

      <section aria-labelledby="convites-lista">
        <h2 id="convites-lista" className={styles.cardTitle} style={{ marginBottom: 12 }}>
          Seus convites
        </h2>

        {convites.length === 0 ? (
          <p className={styles.empty}>Você ainda não gerou convites.</p>
        ) : (
          <ul className={styles.list}>
            {convites.map((c) => (
              <li key={c.codigo} className={styles.entry}>
                <div className={styles.entryHead}>
                  <div>
                    <p className={styles.name}>
                      {c.codigo}
                      {c.apelido ? ` · ${c.apelido}` : ""}
                    </p>
                    <p className={styles.muted}>
                      Criado em {dataCurta(c.criado_em)}
                      {c.status === "pendente" && ` · vale até ${dataCurta(c.expira_em)}`}
                      {c.status === "usado" && c.usado_por_nome && ` · usado por ${c.usado_por_nome}`}
                    </p>
                  </div>
                  <span className={`${styles.chip} ${c.status === "pendente" ? "" : c.status === "usado" ? styles.chipOn : styles.chipOff}`}>
                    {ROTULOS[c.status]}
                  </span>
                </div>

                {c.status === "pendente" && (
                  <div className={styles.inline}>
                    <button type="button" className={styles.btnGhost} onClick={() => copiar(linkDe(c.codigo), "Link")}>
                      Copiar link
                    </button>
                    <a
                      className={styles.btnGhost}
                      style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}
                      href={`https://wa.me/?text=${encodeURIComponent(textoZap(c.codigo))}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      WhatsApp
                    </a>
                    <button
                      type="button"
                      className={styles.btnDanger}
                      disabled={ocupado === c.codigo}
                      onClick={() => cancelar(c.codigo)}
                    >
                      {ocupado === c.codigo ? "Cancelando…" : "Cancelar"}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}