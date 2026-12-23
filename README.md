# golden-oddjobs-consumers

**Kafka (KRaft), Kafka UI y los tres consumers Node.js** de Golden-Oddjobs. Cada consumer tiene su propio consumer group y delega el trabajo en una Lambda. El `docker-compose` de `infra/` levanta todo lo de la EC2 golden-kafka, incluido `ms-payments`.

> Documentación del sistema completo en [`ms-goldenoddjobs-bff/docs`](https://github.com/golden-oddjobs/ms-goldenoddjobs-bff/tree/main/docs).

**Stack:** Node.js 20 (ESM), kafkajs 2.2, @aws-sdk/client-lambda, Apache Kafka 3.8.1, provectuslabs/kafka-ui · **Corre en:** EC2 golden-kafka (t3.small).

## Consumers

| Consumer | Group | Topics | Filtra | Lambda | Resultado |
|---|---|---|---|---|---|
| `c_logs` | `logs` | `pagos`, `operaciones` | Todo | `golden-log-writer` | Fila en DynamoDB `OperationLog` (auditoría) |
| `c_compras` | `compras` | `pagos` | `PAYMENT_APPROVED` | `golden-purchases` | Fila en Supabase `compra` ("Mis compras") |
| `c_desbloqueo` | `desbloqueo` | `pagos` | `PAYMENT_APPROVED` | `golden-unlock` | Solicitud `ENTREGADA` → `PAGADA` |

`c_compras` y `c_desbloqueo` procesan **partes distintas del mismo pago** en grupos distintos: Kafka entrega cada evento a los dos de forma independiente, y cada grupo avanza con su propio offset.

## C3: componentes

```mermaid
flowchart TB
    KF[("Kafka · pagos / operaciones")]

    subgraph CONS["golden-oddjobs-consumers · Node.js 20"]
        subgraph CS["src/consumers"]
            L["logs.js<br/><i>[Consumer · group logs]</i>"]
            P["purchases.js<br/><i>[Consumer · group compras]</i>"]
            U["unlock.js<br/><i>[Consumer · group desbloqueo]</i>"]
        end
        subgraph SH["src/shared"]
            SC["consumer.js<br/><i>startConsumer()</i><br/>suscribe, filtra y maneja errores"]
            EV["events.js<br/><i>parseEvent(), isApprovedPayment(), TOPICS</i>"]
            LA["lambda.js<br/><i>invokeLambda() + withRetries()</i><br/>síncrono, 3 intentos"]
            CF["config.js<br/><i>requireEnv(), brokers, región</i>"]
        end
    end

    KF --> L & P & U
    L & P & U --> SC
    SC --> EV
    SC --> LA
    SC --> CF
    LA --> LW["λ golden-log-writer"]
    LA --> LP["λ golden-purchases"]
    LA --> LU["λ golden-unlock"]
```

## `infra/docker-compose.yml`

| Servicio | Imagen / build | Notas |
|---|---|---|
| `kafka` | `apache/kafka:3.8.1` | KRaft, 1 broker. Listeners `INTERNAL kafka:29092`, `EXTERNAL <IP privada>:9092` y `CONTROLLER 9093`. Healthcheck y `mem_limit` 750m |
| `kafka-init` | `apache/kafka:3.8.1` | Crea `pagos` y `operaciones` (2 particiones cada uno) |
| `kafka-ui` | `provectuslabs/kafka-ui:v0.7.2` | Puerto 8080 con login (`KAFKA_UI_USER` / `KAFKA_UI_PASSWORD`) |
| `c-logs`, `c-compras`, `c-desbloqueo` | build `..` (node:20-alpine) | 128m cada uno |
| `ms-payments` | build `../../ms-goldenoddjobs-payments` | Puerto 8084, `-Xmx256m` |

Las credenciales de AWS no van en el `.env`: los consumers usan el rol de la instancia (`LabInstanceProfile`, IMDSv2 con hop limit 2).

El bootstrap de [`golden-oddjobs-infra`](https://github.com/golden-oddjobs/golden-oddjobs-infra) automatiza estos pasos en una EC2 nueva:

```bash
cd ~/golden-oddjobs-consumers/infra
cp .env.example .env    # IP privada, usuario de Kafka UI, nombres de Lambdas, Supabase, Cognito, API_SECRET
docker compose up -d --build
docker compose logs -f c-logs
```

**Security Group:** 9092 solo desde el SG de la EC2 apps, 8080 solo desde la IP del dueño y 8084 abierto (el Gateway no tiene IP fija; lo protege `x-api-secret`).

## Probar y desplegar

```bash
npm ci && npm test     # node --test: parseo y filtros de eventos
```

El workflow despliega con el runner self-hosted `kafka`: `docker compose up -d --build --force-recreate --no-deps c-logs c-compras c-desbloqueo` y espera hasta 2 minutos a que cada consumer registre `listening on`.
