export enum ValueProject {
    LTE100JT = '≤Rp100Juta',
    GT100LTE300JT = '>Rp100Juta-300Juta/bulan',
    GT300LTE2M = '>Rp300Juta-2Miliar/bulan',
    GT2LTE10M = '>Rp2Miliar-10Miliar/bulan',
    GT10M = '> Rp10Miliar/bulan',
}

export function getValueRange(value: number | null): ValueProject {
    if (!value || value <= 100_000_000) {
        return ValueProject.LTE100JT;
    } else if (value <= 300_000_000) {
        return ValueProject.GT100LTE300JT;
    } else if (value <= 2_000_000_000) {
        return ValueProject.GT300LTE2M;
    } else if (value <= 10_000_000_000) {
        return ValueProject.GT2LTE10M;
    } else {
        return ValueProject.GT10M;
    }
}