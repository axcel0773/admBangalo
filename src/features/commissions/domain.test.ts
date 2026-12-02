import { describe, expect, it } from "vitest";

import {
  commissionForPercent,
  commissionOf,
  describeCommissionShare,
  evenPlan,
  findBrokerByName,
  guestShapedPlan,
  installmentTotals,
  phoneForBrokerName,
  totalCommissions,
} from "./domain";

describe("comissão do corretor", () => {
  it("lê a comissão das colunas da reserva", () => {
    expect(
      commissionOf({
        broker_id: null,
        broker_name: null,
        commission_amount: null,
        commission_paid_on: null,
        commission_method: null,
      }),
    ).toBeNull();
    expect(
      commissionOf(
        {
          broker_id: "b1",
          broker_name: "Carlos",
          commission_amount: 120,
          commission_paid_on: "2026-11-25",
          commission_method: "pix",
        },
        "(73) 99812-3456",
      ),
    ).toEqual({
      brokerId: "b1",
      brokerName: "Carlos",
      brokerPhone: "(73) 99812-3456",
      amount: 120,
      paidOn: "2026-11-25",
      method: "pix",
    });
  });

  it("atalhos de porcentagem dão reais inteiros sobre a hospedagem", () => {
    expect(commissionForPercent(1200, 10)).toBe(120);
    expect(commissionForPercent(1333.33, 5)).toBe(67);
    expect(commissionForPercent(0, 10)).toBe(0);
    expect(commissionForPercent(6000, 5)).toBe(300);
    expect(commissionForPercent(6000, 10)).toBe(600);
  });

  it("descreve a parte da hospedagem", () => {
    expect(describeCommissionShare(120, 1200)).toBe("10% da hospedagem");
    expect(describeCommissionShare(90, 1200)).toBe("7,5% da hospedagem");
    expect(describeCommissionShare(300, 6000)).toBe("5% da hospedagem");
    expect(describeCommissionShare(120, 0)).toBeNull();
    expect(describeCommissionShare(300, 0)).toBeNull();
  });
});

describe("findBrokerByName", () => {
  const brokers = [{ id: "1", name: "Débora", phone: null }];

  it("acha sem diferenciar maiúsculas e espaços", () => {
    expect(findBrokerByName(brokers, " débora ")).toEqual(brokers[0]);
  });

  it("nome vazio ou desconhecido não acha", () => {
    expect(findBrokerByName(brokers, "")).toBeNull();
    expect(findBrokerByName(brokers, "Ana")).toBeNull();
  });

  it("ignora o próprio corretor ao editar", () => {
    expect(findBrokerByName(brokers, "Débora", "1")).toBeNull();
  });
});

describe("phoneForBrokerName", () => {
  const brokers = [
    { id: "1", name: "Ana", phone: "(73) 99812-3456" },
    { id: "2", name: "Carla", phone: null },
  ];

  it("preenche com o telefone do corretor achado quando o campo está vazio", () => {
    expect(phoneForBrokerName(brokers, "Ana", "", false)).toEqual({
      phone: "(73) 99812-3456",
      autoFilled: true,
    });
  });

  it("'Ana' depois 'Ana Maria': limpa o telefone preenchido sozinho", () => {
    const first = phoneForBrokerName(brokers, "Ana", "", false);
    expect(phoneForBrokerName(brokers, "Ana M", first.phone, first.autoFilled)).toEqual({
      phone: "",
      autoFilled: false,
    });
  });

  it("trocar Ana por Carla (sem telefone) não leva o telefone da Ana", () => {
    expect(phoneForBrokerName(brokers, "Carla", "(73) 99812-3456", true)).toEqual({
      phone: "",
      autoFilled: false,
    });
  });

  it("nunca sobrescreve nem limpa telefone digitado", () => {
    expect(phoneForBrokerName(brokers, "Ana", "(11) 91111-2222", false)).toEqual({
      phone: "(11) 91111-2222",
      autoFilled: false,
    });
    expect(phoneForBrokerName(brokers, "Outra", "(11) 91111-2222", false)).toEqual({
      phone: "(11) 91111-2222",
      autoFilled: false,
    });
  });
});

describe("totalCommissions", () => {
  it("soma sem erro de centavos", () => {
    expect(
      totalCommissions([
        { commission_amount: 0.1 },
        { commission_amount: 0.2 },
        { commission_amount: null },
      ]),
    ).toBe(0.3);
  });
});

describe("parcelas da comissão", () => {
  it("igual ao hóspede: sinal de 50% da hospedagem dá 50% da comissão (caso da Débora)", () => {
    expect(
      guestShapedPlan({
        commission: 600,
        lodging: 6000,
        steps: [
          { date: "2026-11-30", amount: 3000 },
          { date: "2026-12-29", amount: 3250 },
        ],
        alreadyPaid: 0,
        fallbackDate: "2026-12-29",
      }),
    ).toEqual([
      { amount: 300, dueDate: "2026-11-30" },
      { amount: 300, dueDate: "2026-12-29" },
    ]);
  });

  it("igual ao hóspede tira o que já foi pago à corretora", () => {
    expect(
      guestShapedPlan({
        commission: 600,
        lodging: 6000,
        steps: [
          { date: "2026-11-30", amount: 3000 },
          { date: "2026-12-29", amount: 3250 },
        ],
        alreadyPaid: 300,
        fallbackDate: "2026-12-29",
      }),
    ).toEqual([{ amount: 300, dueDate: "2026-12-29" }]);
  });

  it("sem dinheiro do hóspede previsto: tudo numa parcela", () => {
    expect(guestShapedPlan({ commission: 450, lodging: 4500, steps: [], alreadyPaid: 0, fallbackDate: "2027-01-04" })).toEqual([
      { amount: 450, dueDate: "2027-01-04" },
    ]);
  });

  it("divide em vezes iguais, a primeira com o resto", () => {
    expect(evenPlan(500, 3, "2026-12-01", "2026-12-31")).toEqual([
      { amount: 168, dueDate: "2026-12-01" },
      { amount: 166, dueDate: "2026-12-16" },
      { amount: 166, dueDate: "2026-12-31" },
    ]);
  });

  it("totais: pago, falta e diferença", () => {
    expect(
      installmentTotals(600, [
        { amount: 300, paidOn: "2026-11-30" },
        { amount: 200, paidOn: null },
      ]),
    ).toEqual({ paid: 300, open: 300, gap: 100 });
  });
});
