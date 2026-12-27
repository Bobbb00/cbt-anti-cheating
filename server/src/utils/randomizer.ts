import { OptionKey } from "@cbt/shared";
import crypto from "node:crypto";

export function shuffleArray<T>(items: readonly T[]): T[] {
    const array = [...items];
    for(let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const itemI = array[i]; 
        const itemJ = array[j];
        if(itemI !== undefined && itemJ !== undefined) {
            array[i] = itemJ;
            array[j] = itemI;
        }
    }
    return array;
}

export function generateExamToken(length = 6): string {
    const charset = "ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890";
    let token = "";

    for(let i = 0; i < length; i++) {
        const randomIndex = crypto.randomInt(0, charset.length);
        token += charset.charAt(randomIndex);
    }
    return token;
}

export function generateOptionOrder(): OptionKey[] {
    return shuffleArray(["A", "B", "C", "D", "E"]);
}