import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { observer } from "mobx-react-lite";
import type { AdminAuditLogDto } from "@shared/api/models";
import { leroyApi } from "@shared/api/leroyApi";
import {
  ACTION_LABELS,
  actionLabel,
  auditObjectLabel,
  auditTargetHref,
  formatDateTime,
  stateValue,
} from "@shared/lib/admin";
import {
  AdminCard,
  AdminTable,
  PageIntro,
  SelectInput,
  StateBlock,
  type Column,
} from "@shared/ui/admin/AdminUi";
import styles from "./AdminAuditPage.module.scss";

const PAGE_SIZE = 30;

const ENTITIES = [
  { id: "", label: "Все объекты" },
  { id: "product", label: "Товары" },
  { id: "store", label: "Магазины" },
  { id: "complaint", label: "Жалобы" },
  { id: "order", label: "Заказы" },
  { id: "user", label: "Пользователи" },
  { id: "category", label: "Категории" },
];

const ACTIONS = [
  { id: "", label: "Все действия" },
  ...Object.entries(ACTION_LABELS).map(([id, label]) => ({ id, label })),
];

function AdminAuditPage() {
  const [items, setItems] = useState<AdminAuditLogDto[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [entity, setEntity] = useState("");
  const [action, setAction] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    leroyApi
      .adminAudit({
        page,
        limit: PAGE_SIZE,
        entity: entity || undefined,
        action: action || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      })
      .then((result) => {
        if (!alive) return;
        setItems(result.items);
        setTotal(result.total);
      })
      .catch((err: Error) => {
        if (alive) setError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [page, entity, action, dateFrom, dateTo]);

  const filtersKey = JSON.stringify([entity, action, dateFrom, dateTo]);
  const previousFiltersKey = useRef(filtersKey);

  useEffect(() => {
    const filtersChanged = previousFiltersKey.current !== filtersKey;
    previousFiltersKey.current = filtersKey;
    if (filtersChanged && page > 1) {
      setPage(1);
      return;
    }
    return load();
  }, [filtersKey, load, page]);

  const columns: Column<AdminAuditLogDto>[] = [
    { key: "date", label: "Дата", render: (log) => formatDateTime(log.createdAt) },
    { key: "action", label: "Действие", render: (log) => actionLabel(log.action) },
    {
      key: "object",
      label: "Объект",
      render: (log) => {
        const href = auditTargetHref(log);
        return href ? (
          <Link to={href} state={{ from: "/admin/audit" }}>
            {auditObjectLabel(log)}
          </Link>
        ) : (
          auditObjectLabel(log)
        );
      },
    },
    { key: "actor", label: "Кто", render: (log) => log.actorId?.slice(0, 8) ?? "система" },
    {
      key: "before",
      label: "Было → Стало",
      render: (log) => (
        <span className={styles.states}>
          {stateValue(log.before)} → {stateValue(log.after)}
        </span>
      ),
    },
    { key: "reason", label: "Причина", render: (log) => log.reason || "—" },
  ];

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <PageIntro
        title="Журнал действий"
        description="Backend-журнал решений администратора: кто, что и когда изменил."
      />
      <div className={styles.filters}>
        <SelectInput value={entity} onChange={setEntity} options={ENTITIES} />
        <SelectInput value={action} onChange={setAction} options={ACTIONS} />
        <input
          className={styles.dateInput}
          type="date"
          value={dateFrom}
          onChange={(event) => setDateFrom(event.target.value)}
          aria-label="Дата с"
        />
        <input
          className={styles.dateInput}
          type="date"
          value={dateTo}
          onChange={(event) => setDateTo(event.target.value)}
          aria-label="Дата по"
        />
      </div>
      <AdminCard padded={false}>
        {error ? (
          <StateBlock kind="error" text={error} />
        ) : loading ? (
          <StateBlock kind="loading" text="Загружаем журнал…" />
        ) : items.length === 0 ? (
          <StateBlock kind="empty" text="Записей нет" />
        ) : (
          <AdminTable columns={columns} rows={items} />
        )}
      </AdminCard>
      <div className={styles.pagination}>
        <button disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
          Назад
        </button>
        <span>
          Страница {page} из {totalPages} · {total} записей
        </span>
        <button
          disabled={page >= totalPages}
          onClick={() => setPage((value) => value + 1)}
        >
          Вперёд
        </button>
      </div>
    </div>
  );
}

export default observer(AdminAuditPage);
