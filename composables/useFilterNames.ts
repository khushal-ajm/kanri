/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: GPL-3.0-or-later

Kanri is an offline Kanban board app made using Tauri and Nuxt.
Copyright (C) 2022-2026 trobonox <hello@trobo.dev>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import type { Ref } from "vue";
import type { Tag } from "@/types/kanban-types";
import { NONE, tagKey, type FilterCondition, type FilterField } from "@/utils/cardFilter";

/** What a filter's fields and values are called, in the user's language. */
export const useFilterNames = (tags: Ref<Tag[]>) => {
  const { t, locale } = useI18n();

  const fieldName = (field: FilterField) => t(`components.kanban.filter.fields.${field}`);

  const known = (field: FilterField, value: string): string => {
    if (field === "type") return t(`modals.editCard.types.${value}`);
    if (field === "priority") return t(`modals.editCard.priorities.${value}`);
    return tags.value.find((tag) => tagKey(tag) === value)?.text ?? value;
  };

  /** A value on its own, as in a menu: "No type", "Next 7 days". */
  const valueName = (field: FilterField, value: string): string => {
    if (field === "due" || field === "has") return t(`components.kanban.filter.values.${field}.${value}`);
    return value === NONE ? t(`components.kanban.filter.values.${field}.none`) : known(field, value);
  };

  /** A value inside a sentence: "none", "in the next 7 days". */
  const valueInSentence = (field: FilterField, value: string): string => {
    if (value === NONE) return t("components.kanban.filter.none");
    if (field === "due" || field === "has") return t(`components.kanban.filter.inSentence.${field}.${value}`);
    return known(field, value);
  };

  /** The sentence for a condition, as `message` with its `field` and `values`. */
  const describe = ({ field, not, values, match }: FilterCondition) => {
    const list = new Intl.ListFormat(locale.value.replace("_", "-"), { type: !not && match === "all" ? "conjunction" : "disjunction" });
    const kind = field === "has" ? (not ? "hasNo" : "has") : not ? "isNot" : "is";
    return {
      message: `components.kanban.filter.sentence.${kind}`,
      field: fieldName(field),
      values: list.format(values.map((value) => valueInSentence(field, value))),
    };
  };

  const sentence = (condition: FilterCondition) => {
    const { message, field, values } = describe(condition);
    return t(message, { field, values });
  };

  return { fieldName, valueName, describe, sentence };
};
