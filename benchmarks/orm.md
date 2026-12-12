---
title: PHP ORM Benchmarks
description: Cycle ORM, Doctrine, Eloquent and Yii ActiveRecord compared on the same scenarios against hand-written PDO, on SQLite, PostgreSQL and MySQL.
aside: false
outline: false
editLink: false
---

# PHP ORM Benchmarks

How much an ORM costs compared to the queries you would write by hand. Every ORM runs the same scenarios on the same data, and every result is compared with hand-written PDO measured on the same machine in the same run.

<ParrotInfo>

**Results are scored in parrots.** A score is 100 divided by how many times the ORM is slower than PDO. Plain PDO scores 100 parrots, and an ORM four times slower than it scores 25.

The more parrots, the faster the ORM: at 100 it would be as fast as hand-written PDO. The overall score is the geometric mean of the scores across all scenarios.

</ParrotInfo>

The numbers come from [php-testo/benchmarks-orm](https://github.com/php-testo/benchmarks-orm). Each release of that repository benchmarks the ORM versions it pins and publishes the run here, so you can go back to any earlier run and see how the ORMs changed between versions.

<OrmBenchmarks />

## How it is measured

- **Same data.** 1000 users with 10 posts each. SQLite lives in memory; PostgreSQL and MySQL run as services next to the runner.
- **Same work.** Before measuring, every ORM is checked against PDO: the same rows loaded, the same rows written, everything rolled back.
- **Isolated processes.** Each ORM has its own Composer project, and [PHPBench](https://github.com/phpbench/phpbench) runs every iteration in a fresh process with OPcache on. The time shown is the mode of the iterations.
- **Fair baseline.** PDO runs next to every ORM on the same runner; the baseline is the median of those runs, so one noisy run can't skew the ratios.
- **Writes leave no trace.** Inserts, updates and deletes run in a transaction that is rolled back.
- **GitHub-hosted runners.** Absolute times move between runner machines; compare ratios rather than microseconds across runs.

The scenarios, the entity mappings and the exact settings are in the [repository](https://github.com/php-testo/benchmarks-orm#how-it-works). Spotted something unfair to one of the ORMs? [Open an issue](https://github.com/php-testo/benchmarks-orm/issues).
