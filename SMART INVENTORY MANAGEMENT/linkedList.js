/**
 * Smart Inventory Management System - Linked List Core
 */

class InventoryNode {
  constructor(id, name, category, quantity, price, reorderLevel) {
    this.id = String(id);
    this.name = String(name);
    this.category = String(category);
    this.quantity = parseInt(quantity, 10) || 0;
    this.price = parseFloat(price) || 0.0;
    this.reorderLevel = parseInt(reorderLevel, 10) || 0;
    this.next = null;
  }
}

class InventoryLinkedList {
  constructor() {
    this.head = null;
    this.size = 0;
  }

  /**
   * Compare two nodes based on sorting key
   */
  compare(nodeA, nodeB, sortBy) {
    let valA = nodeA[sortBy];
    let valB = nodeB[sortBy];

    if (sortBy === 'name' || sortBy === 'category') {
      return String(valA).localeCompare(String(valB), undefined, { sensitivity: 'base', numeric: true });
    }
    
    if (sortBy === 'id') {
      // Try comparing as numbers if they are numeric IDs
      const numA = Number(valA);
      const numB = Number(valB);
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB;
      }
      return String(valA).localeCompare(String(valB));
    }

    // Number comparisons for price and quantity
    return Number(valA) - Number(valB);
  }

  /**
   * Insert a node in a sorted position and record steps for the visualizer
   */
  insertSorted(newNode, sortBy = 'id') {
    const steps = [];
    this.size++;

    steps.push({
      type: 'start-insert',
      nodeId: null,
      message: `Initiating insertion of "${newNode.name}" (ID: ${newNode.id}), sorted by ${sortBy.toUpperCase()}.`
    });

    if (!this.head) {
      this.head = newNode;
      steps.push({
        type: 'insert-head-empty',
        nodeId: newNode.id,
        message: `List is empty. Setting Head to point to the new node (ID: ${newNode.id}).`
      });
      return steps;
    }

    steps.push({
      type: 'compare-head',
      nodeId: this.head.id,
      message: `Comparing new node values with current Head (ID: ${this.head.id}).`
    });

    // Check if new node should precede current head
    if (this.compare(newNode, this.head, sortBy) < 0) {
      newNode.next = this.head;
      this.head = newNode;
      steps.push({
        type: 'insert-head',
        nodeId: newNode.id,
        message: `New node is smaller than current Head. Set new node's next to Head, and updated Head to new node.`
      });
      return steps;
    }

    let current = this.head;
    steps.push({
      type: 'traverse',
      nodeId: current.id,
      message: `Traversal starting from Head (ID: ${current.id}).`
    });

    while (current.next) {
      steps.push({
        type: 'compare-next',
        nodeId: current.id,
        nextId: current.next.id,
        message: `Comparing new node values with next node (ID: ${current.next.id}).`
      });

      if (this.compare(newNode, current.next, sortBy) < 0) {
        break; // Insert between current and current.next
      }

      current = current.next;
      steps.push({
        type: 'traverse',
        nodeId: current.id,
        message: `Moving pointer forward to next node (ID: ${current.id}).`
      });
    }

    // Perform insertion
    newNode.next = current.next;
    current.next = newNode;
    
    steps.push({
      type: 'insert-middle',
      nodeId: current.id,
      insertedId: newNode.id,
      nextId: newNode.next ? newNode.next.id : null,
      message: `Inserted new node (ID: ${newNode.id}) after Node (ID: ${current.id}).`
    });

    return steps;
  }

  /**
   * Delete node by ID and record steps for the visualizer
   */
  deleteById(id) {
    id = String(id);
    const steps = [];

    steps.push({
      type: 'start-delete',
      nodeId: null,
      message: `Initiating deletion of product with ID: ${id}.`
    });

    if (!this.head) {
      steps.push({
        type: 'delete-empty',
        nodeId: null,
        message: `List is empty. Operation aborted.`
      });
      return { success: false, steps };
    }

    steps.push({
      type: 'compare-delete',
      nodeId: this.head.id,
      message: `Checking if Head Node (ID: ${this.head.id}) matches target ID ${id}.`
    });

    if (this.head.id === id) {
      steps.push({
        type: 'delete-head',
        nodeId: this.head.id,
        nextId: this.head.next ? this.head.next.id : null,
        message: `Match found at Head! Redirecting Head pointer to next node (ID: ${this.head.next ? this.head.next.id : 'null'}).`
      });
      this.head = this.head.next;
      this.size--;
      return { success: true, steps };
    }

    let current = this.head;
    while (current.next) {
      steps.push({
        type: 'compare-delete-next',
        nodeId: current.id,
        nextId: current.next.id,
        message: `Checking if next Node (ID: ${current.next.id}) matches target ID ${id}.`
      });

      if (current.next.id === id) {
        const deletedId = current.next.id;
        const skipToId = current.next.next ? current.next.next.id : null;
        
        steps.push({
          type: 'delete-node',
          nodeId: current.id,
          targetId: deletedId,
          nextId: skipToId,
          message: `Match found! Re-linking Node (ID: ${current.id}) to point to Node (ID: ${skipToId ? skipToId : 'null'}), bypassing target Node (ID: ${deletedId}).`
        });
        
        current.next = current.next.next;
        this.size--;
        return { success: true, steps };
      }

      current = current.next;
      steps.push({
        type: 'traverse',
        nodeId: current.id,
        message: `Moving pointer forward to next node (ID: ${current.id}).`
      });
    }

    steps.push({
      type: 'delete-not-found',
      nodeId: null,
      message: `Product with ID ${id} not found in the inventory.`
    });

    return { success: false, steps };
  }

  /**
   * Find product by ID and record steps for the visualizer
   */
  findById(id) {
    id = String(id);
    const steps = [];
    let current = this.head;

    steps.push({
      type: 'start-search',
      nodeId: null,
      message: `Initiating search for product ID: ${id}.`
    });

    while (current) {
      steps.push({
        type: 'compare-search',
        nodeId: current.id,
        message: `Comparing target ID ${id} with current Node (ID: ${current.id}, Name: ${current.name}).`
      });

      if (current.id === id) {
        steps.push({
          type: 'search-found',
          nodeId: current.id,
          message: `Match found! Product "${current.name}" identified.`
        });
        return { node: current, steps };
      }

      current = current.next;
      if (current) {
        steps.push({
          type: 'traverse',
          nodeId: current.id,
          message: `Moving pointer forward to next node (ID: ${current.id}).`
        });
      }
    }

    steps.push({
      type: 'search-not-found',
      nodeId: null,
      message: `Product ID ${id} was not found in the inventory.`
    });

    return { node: null, steps };
  }

  /**
   * Convert linked list nodes to standard array
   */
  toArray() {
    const listArray = [];
    let current = this.head;
    while (current) {
      listArray.push(current);
      current = current.next;
    }
    return listArray;
  }
  
  /**
   * Clear the entire linked list
   */
  clear() {
    this.head = null;
    this.size = 0;
  }
}

// Export classes if in Node environment, otherwise attach to window for browser use
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { InventoryNode, InventoryLinkedList };
} else {
  window.InventoryNode = InventoryNode;
  window.InventoryLinkedList = InventoryLinkedList;
}
