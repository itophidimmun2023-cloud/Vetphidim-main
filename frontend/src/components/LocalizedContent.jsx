import { cloneElement, isValidElement } from 'react';
import { useI18n } from '../context/I18nContext.jsx';

const TEXT_PROPS = new Set([
  'alt',
  'aria-label',
  'ariaLabel',
  'breadcrumb',
  'description',
  'emptyMessage',
  'label',
  'message',
  'placeholder',
  'searchPlaceholder',
  'subtitle',
  'title',
]);

const localizeColumns = (columns, tText) =>
  Array.isArray(columns)
    ? columns.map((column) =>
        column && typeof column === 'object'
          ? {
              ...column,
              ...(typeof column.label === 'string' ? { label: tText(column.label) } : {}),
            }
          : column,
      )
    : columns;

const localizeNode = (node, tText) => {
  if (typeof node === 'string') return tText(node);
  if (Array.isArray(node)) return node.map((item) => localizeNode(item, tText));
  if (!isValidElement(node)) return node;

  const props = {};
  Object.entries(node.props).forEach(([key, value]) => {
    if (TEXT_PROPS.has(key) && typeof value === 'string') {
      props[key] = tText(value);
    } else if (key === 'columns') {
      props[key] = localizeColumns(value, tText);
    }
  });

  return cloneElement(node, props, localizeNode(node.props.children, tText));
};

export default function LocalizedContent({ children }) {
  const { tText } = useI18n();
  return localizeNode(children, tText);
}
