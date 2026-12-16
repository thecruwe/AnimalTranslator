import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../shared/prisma/prisma.service.js';

/** Чтение данных knowledge. */
@Injectable()
export class KnowledgeQueries {
  constructor(private readonly prisma: PrismaService) {}

  listSpecies() {
    return this.prisma.species.findMany({ orderBy: { id: 'asc' } });
  }

  async getSpecies(id: string) {
    const species = await this.prisma.species.findUnique({ where: { id } });
    if (!species) throw new NotFoundException(`Вида «${id}» нет в базе`);
    return species;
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
