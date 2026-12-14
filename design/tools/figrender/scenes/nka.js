// size 1200x1000
// Na⁺/K⁺-ATP-аза: α (TM + цитозолни домейни A, N, P), β и γ; 3 Na⁺ навън, 2 K⁺ навътре, ATP → ADP + Pᵢ
const PZ = 1.6; R.add(S1.membrane(T, { w: 30, d: 4.4, sp: 0.86 }));
const a = seat(prot(["nka_tm", "nka_a", "nka_n", "nka_p"].map(n => "m/mol/" + n + ".txt"), 0xc2566b, {}), 0, 0, PZ);
const b = seat(prot(["m/mol/nka_b.txt", "m/mol/nka_g.txt"], 0x9a92a6, {}), 0, 0, PZ);
ionsAt("na", [[-2.4, 6.6, PZ + 3.4], [-0.6, 7.6, PZ + 3.2], [1.2, 6.5, PZ + 3.6]]);
ionsAt("k", [[-3.6, -3.4, PZ + 4.4], [-2.0, -2.9, PZ + 4.6]]);
mol("atp", 3.6, -8.6, PZ + 4.6, 2.8, 0, -0.5);
arrow(0xf76707, [-6.2, -3.6, PZ + 4], [-6.2, 7.8, PZ + 4], 0.24); arrow(0x7950f2, [6.8, 6.4, PZ + 4], [6.8, -3.4, PZ + 4], 0.24);
R.look([0, -1.0, 0], 47, 0.2, 1.33);
return { anchors: { alpha: [-3, -7, PZ + 3], beta: [3.2, 4.6, PZ], na: [-0.6, 7.6, PZ + 3.2], k: [-2.8, -3.2, PZ + 4.5], atp: [3.6, -8.6, PZ + 4.6], out: [-14, 5, 0], inn: [-14, -5, 0] }, after: async () => { await R.wait(200); } };
