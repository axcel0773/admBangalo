import { describe, expect, it } from "vitest";

import {
  commissionForPercent,
  commissionOf,
  describeCommissionShare,
  findBrokerByName,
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
