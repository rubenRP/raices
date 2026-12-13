<script setup lang="ts">
/** Shown by the charts when the tree has nobody yet. */
</script>

<template>
  <div class="grid place-items-center h-full p-6">
    <UEmpty
      icon="i-lucide-sprout"
      title="Todavía no hay nadie en el árbol"
      description="Añade la primera persona (por ejemplo, tú) y desde su ficha ve sumando padres, abuelos e hijos."
      :actions="[{ label: 'Ir a Personas', icon: 'i-lucide-users', to: '/personas' }]"
    />
  </div>
</template>
