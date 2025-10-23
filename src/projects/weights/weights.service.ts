import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';


type CacheEntry<T> = { data: T; expiresAt: number };

@Injectable()
export class WeightService {
    private cacheByCategory = new Map<string, CacheEntry<Record<string, number>>>();
    private ttlMs = 5 * 60 * 1000; // 5 menit

    constructor(
        private prisma: PrismaService,
        private logService: LogService,
    ) { }

    private now() { return Date.now(); }
    private isExpired(entry?: CacheEntry<any>) { return !entry || this.now() > entry.expiresAt; }
    private setCache(category: string, data: Record<string, number>) {
        this.cacheByCategory.set(category, { data, expiresAt: this.now() + this.ttlMs });
    }
    invalidateCategory(category: string) { this.cacheByCategory.delete(category); }

    // Ambil semua bobot per kategori sebagai map key_name -> number
    async getWeightsMap(category: string): Promise<Record<string, number>> {
        const cached = this.cacheByCategory.get(category);
        if (!this.isExpired(cached)) return cached!.data;

        const rows = await this.prisma.weightPropject.findMany({
            where: { category },
            select: { key_name: true, weight_value: true },
            orderBy: { key_name: 'asc' },
        });

        const map: Record<string, number> = {};
        for (const r of rows) map[r.key_name] = Number(r.weight_value);
        this.setCache(category, map);
        return map;
    }

    // Ambil satu bobot; fallback jika tidak ditemukan
    async getWeight(category: string, key: string, fallback = 0): Promise<number> {
        const map = await this.getWeightsMap(category);
        return map[key] ?? fallback;
    }

    // Hitung bobot nilai dari kategori 'value_threshold'
    // Skema yang disarankan:
    // key_name numerik ambang: '100000000', '300000000', '2000000000', '10000000000'
    // satu sentinel: 'INF' untuk > ambang terbesar
    async getValueWeight(value: number): Promise<number> {
        const category = 'value_threshold';

        // Bisa di-cache juga, tetapi ambang perlu di-sort; ambil sekali lalu cache map biasa (opsional tambahan cache khusus).
        const rows = await this.prisma.weightPropject.findMany({
            where: { category },
            select: { key_name: true, weight_value: true },
        });

        const thresholds: { limit: number; w: number }[] = [];
        let infWeight: number | null = null;

        for (const r of rows) {
            const key = r.key_name.trim();
            if (key.toUpperCase() === 'INF') {
                infWeight = Number(r.weight_value);
            } else {
                const limit = Number(key);
                if (!Number.isNaN(limit)) thresholds.push({ limit, w: Number(r.weight_value) });
            }
        }

        thresholds.sort((a, b) => a.limit - b.limit);
        for (const t of thresholds) {
            if (value <= t.limit) return t.w;
        }
        return infWeight ?? 0;
    }

    // Admin: set satu bobot (upsert) + invalidasi cache
    async setWeight(params: { category: string; key_name: string; weight_value: number; description?: string }) {
        const { category, key_name, weight_value, description } = params;
        const row = await this.prisma.weightPropject.upsert({
            where: { category_key_name: { category, key_name } },
            update: { weight_value, description },
            create: { category, key_name, weight_value, description },
        });
        this.invalidateCategory(category);
        return row;
    }

    // Admin: upsert batch idempotent
    async upsertMany(items: Array<{ category: string; key_name: string; weight_value: number; description?: string }>) {
        if (!items.length) return { count: 0 };
        await this.prisma.$transaction(
            items.map((it) =>
                this.prisma.weightPropject.upsert({
                    where: { category_key_name: { category: it.category, key_name: it.key_name } },
                    update: { weight_value: it.weight_value, description: it.description },
                    create: { category: it.category, key_name: it.key_name, weight_value: it.weight_value, description: it.description },
                }),
            ),
        );
        const cats = new Set(items.map((i) => i.category));
        for (const c of cats) this.invalidateCategory(c);
        return { count: items.length };
    }


    async findAll(data?: any) {
        const where: any = {};

        if (data.search) {
            where.OR = [{ key_name: { contains: data.search } }];
        }

        const page = Number(data.page) || 1;
        const perPage = Number(data.per_page) || 10;

        const sortBy = data.sortBy || 'key_name';
        const order = data.order === 'desc' ? 'desc' : 'asc';

        const skip = (page - 1) * perPage;

        const totalItems = await this.prisma.weightPropject.count({
            where,
        });

        const totalPages = Math.ceil(totalItems / perPage);

        const items = await this.prisma.weightPropject.findMany({
            where,
            skip: skip,
            take: perPage,
            orderBy: {
                [sortBy]: order,
            },
        });

        return {
            total_items: totalItems,
            total_pages: totalPages,
            current_page: page,
            per_page: perPage,
            data: items,
        };
    }

    async findOne(id: number) {
        return this.prisma.weightPropject.findUnique({ where: { id } });
    }

    async update(id: number, data: any, logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.weightPropject.update({
                where: {
                    id: id,
                },
                data,
            });

            if (logs) {
                await this.logService.updateLog(
                    id,
                    logs.item_type,
                    logs.old_value,
                    result,
                    logs.userId,
                    tx,
                );
            }

            return result;
        });

        return transaction;
    }
}
