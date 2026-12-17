import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../shared/prisma/prisma.service.js';

/** Чтение данных knowledge. */
@Injectable()
export class KnowledgeQueries {
  constructor(private readonly prisma: PrismaService) {}

  /** Виды с числом действующих правил: ноль значит, что трактовать сигналы вида пока не по чему. */
  async listSpecies() {
    const species = await this.prisma.species.findMany({
      include: { _count: { select: { rules: { where: { status: 'active' } } } } },
      orderBy: { id: 'asc' },
    });
    return species.map(({ _count, ...s }) => ({ ...s, ruleCount: _count.rules }));
  }

  async getSpecies(id: string) {
    const species = await this.prisma.species.findUnique({ where: { id } });
    if (!species) throw new NotFoundException(`Вида «${id}» нет в базе`);
    return species;
  }

  /** Вид правила, в том числе отозванного. Вид у правила не меняется. */
  async findRuleSpeciesId(ruleId: string) {
    return (await this.prisma.rule.findUnique({ where: { id: ruleId } }))?.speciesId;
  }

  /** Вид, к правилу которого относится действие куратора. */
  async findBatchSpeciesId(batchId: string) {
    const link = await this.prisma.ruleSource.findFirst({
      where: { batchId, origin: 'curator' },
      include: { rule: true },
    });
    return link?.rule.speciesId;
  }

  /**
   * Всё, что известно о виде: словарь и правила с источниками. Отозванные строки тоже отдаются, со статусом:
   * решает, что из-за них не применяется, движок трактовки.
   */
  async getSpeciesKnowledge(id: string) {
    const { name } = await this.getSpecies(id);
    const features = await this.prisma.feature.findMany({ where: { speciesId: id }, orderBy: { code: 'asc' } });
    const rules = await this.prisma.rule.findMany({
      where: { speciesId: id },
      include: {
        conditions: { include: { feature: true } },
        sources: { include: { source: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
      },
      orderBy: { code: 'asc' },
    });
    return {
      id,
      name,
      features: features.map(({ code, kind, category, label, synonyms, status }) => ({
        code,
        kind,
        category,
        label,
        synonyms,
        status,
      })),
      rules: rules.map((rule) => ({
        id: rule.id,
        code: rule.code,
        interpretation: rule.interpretation,
        baseWeight: rule.baseWeight,
        status: rule.status,
        conditions: rule.conditions
          .map(({ feature, role }) => ({ feature: feature.code, role }))
          .sort((a, b) => a.role.localeCompare(b.role) || a.feature.localeCompare(b.feature)),
        sources: rule.sources.map(({ source, quote, locator, paraphraseRu, status }) => ({
          code: source.code,
          citation: source.citation,
          authors: source.authors,
          year: source.year,
          title: source.title,
          doi: source.doi,
          isbn: source.isbn,
          url: source.url,
          evidenceLevel: source.evidenceLevel,
          verification: source.verification,
          verificationNote: source.verificationNote,
          origin: source.origin,
          quote,
          locator,
          paraphraseRu,
          // Отозванный источник не действует, даже если привязка к правилу осталась
          status: source.status === 'active' ? status : source.status,
        })),
      })),
    };
  }

  /** Действующие данные вида для показа: словарь для ввода и правила с источниками. */
  async getCatalog(id: string) {
    const { latinName } = await this.getSpecies(id);
    const { name, features, rules } = await this.getSpeciesKnowledge(id);
    const active = <T extends { status: string }>(rows: T[]) =>
      rows.filter((r) => r.status === 'active').map(({ status: _status, ...row }) => row);
    return {
      id,
      name,
      latinName,
      features: active(features),
      rules: active(rules).map((rule) => ({ ...rule, sources: active(rule.sources) })),
    };
  }

  /** Код и текст правил по id, в том числе отозванных: для журнала и списка множителей. */
  async describeRules(ids: string[]) {
    const rules = await this.prisma.rule.findMany({ where: { id: { in: ids } } });
    return new Map(rules.map(({ id, code, interpretation }) => [id, { code, interpretation }]));
  }

  /** Всё, что добавил куратор, новое сверху. Откаченное остаётся в списке со статусом revoked. */
  async listCuratorSources() {
    const links = await this.prisma.ruleSource.findMany({
      where: { origin: 'curator' },
      include: { source: true, rule: true },
      orderBy: { createdAt: 'desc' },
    });
    return links.map(({ source, rule, ...link }) => ({
      batchId: link.batchId,
      status: link.status,
      createdAt: link.createdAt,
      revokedAt: link.revokedAt,
      rule: { id: rule.id, code: rule.code, speciesId: rule.speciesId, interpretation: rule.interpretation },
      source: {
        code: source.code,
        citation: source.citation,
        authors: source.authors,
        year: source.year,
        title: source.title,
        doi: source.doi,
        isbn: source.isbn,
        url: source.url,
        evidenceLevel: source.evidenceLevel,
        verification: source.verification,
        verificationNote: source.verificationNote,
      },
      quote: { quote: link.quote, locator: link.locator, paraphraseRu: link.paraphraseRu },
    }));
  }
}
