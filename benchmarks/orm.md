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

**Results are scored in [parrots](#faq).**

The more parrots, the faster the ORM.

</ParrotInfo>

The numbers come from [php-testo/benchmarks-orm](https://github.com/php-testo/benchmarks-orm). Each release of that repository benchmarks the ORM versions it pins and publishes the run here, so you can go back to any earlier run and see how the ORMs changed between versions.

<OrmBenchmarks />

## FAQ

::: question How are parrots counted?
Each scenario is scored like this:

<p class="formula">parrots = 1000 × T<sub>ref</sub> / (T<sub>ref</sub> + overhead)</p>

- **overhead** is T<sub>ORM</sub> − T<sub>PDO</sub>, the time the ORM adds to hand-written PDO on this database.
- **T<sub>ref</sub>** is the time of PDO in the same scenario on SQLite in memory, an almost instant database, measured on the same machine as the overhead. Each database runs on its own runner, and the runners differ in speed: with both times from one machine, its speed cancels out.

Plain PDO has no overhead, so it scores 1000. An ORM whose overhead is three times T<sub>ref</sub> would be four times slower than PDO on an instant database, and scores 250. The latency of the database is not in the formula, so the same overhead earns the same parrots on any database.

The overall score is the geometric mean of the parrots across all scenarios.
:::

::: question Why parrots and not just the overhead?
The overhead is in microseconds, and microseconds don't add up across scenarios. Loading one user costs an ORM tens of microseconds, loading 10 000 posts costs tens of milliseconds. An average of such numbers would be decided by the heaviest scenarios alone, and the light ones would not count.

Parrots divide the overhead by the time plain PDO needs for the same work. That gives a number without units that means the same in every scenario: how much heavier the ORM makes the work. Such numbers can be averaged, and that is how the overall score is built.

There is a second reason. Microseconds depend on the machine: on a twice faster runner the overhead halves, though the ORM hasn't changed. Parrots compare two times measured on the same machine, so the speed of the machine mostly cancels out.

The overhead itself is still on the page: switch the tables to Overhead.
:::

::: question How is it measured?
- **Same data.** 1000 users with 10 posts each. SQLite lives in memory; PostgreSQL and MySQL run as services next to the runner.
- **Same work.** Before measuring, every ORM is checked against PDO: the same rows loaded, the same rows written, everything rolled back.
- **Isolated processes.** Each ORM has its own Composer project, and [PHPBench](https://github.com/phpbench/phpbench) runs every iteration in a fresh process with OPcache on. The time shown is the mode of the iterations.
- **Fair baseline.** PDO runs next to every ORM on the same runner; the baseline is the median of those runs, so one noisy run can't skew the results.
- **Writes leave no trace.** Inserts, updates and deletes run in a transaction that is rolled back.
- **GitHub-hosted runners.** Absolute times move between runner machines; compare parrots rather than microseconds across runs. Even parrots move by up to a quarter when a run lands on another processor model, because the PHP code of an ORM and the C code of PDO speed up differently on different processors. A smaller difference between two runs says more about the machine than about the ORM.

The scenarios, the entity mappings and the exact settings are in the [repository](https://github.com/php-testo/benchmarks-orm#how-it-works). Spotted something unfair to one of the ORMs? [Open an issue](https://github.com/php-testo/benchmarks-orm/issues).
:::
